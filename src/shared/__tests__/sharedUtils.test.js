import test from "node:test";
import assert from "node:assert/strict";

import {
  isValidEmail,
  sanitizeTenDigitPhone,
  isValidTenDigitPhone,
  isValidContactPhone,
  validatePassword,
  validateTempRange,
  validateFullName,
} from "../utils/validation.js";
import {
  normalizeOrganizationName,
  getOrganizationEmailPrefix,
} from "../utils/companyEmail.js";
import { getInitials, formatDeliveryDate } from "../utils/format.js";
import { predictThermalBreach } from "../utils/aiPredictor.js";
import {
  normalizeReceiverDisposition,
  isShipmentActiveForReceiving,
  isShipmentCompletedForDriver,
} from "../constants/statusConstants.js";
import { paginateItems } from "../hooks/usePagination.js";

test("validation helpers validate emails, phones, names, passwords, and temp ranges", () => {
  assert.equal(isValidEmail("ops@cryoguard.ai"), true);
  assert.equal(isValidEmail("invalid-email"), false);
  assert.equal(isValidEmail("user@domain"), false);
  assert.equal(isValidEmail(""), false);

  assert.equal(sanitizeTenDigitPhone("+91 98765-43210"), "9198765432");
  assert.equal(sanitizeTenDigitPhone("98765-43210 ext 99"), "9876543210");
  assert.equal(isValidTenDigitPhone("9876543210"), true);
  assert.equal(isValidTenDigitPhone("98765"), false);

  assert.equal(isValidContactPhone(""), true);
  assert.equal(isValidContactPhone("+91 98765 43210"), true);
  assert.equal(isValidContactPhone("123"), false);

  assert.equal(validatePassword(""), "Password is required.");
  assert.equal(
    validatePassword("12345"),
    "Password must be at least 6 characters."
  );
  assert.equal(validatePassword("secret123"), "");
  assert.equal(
    validatePassword("short", 8),
    "Password must be at least 8 characters."
  );

  assert.equal(
    validateFullName("A"),
    "Full name is required (min 2 characters)."
  );
  assert.equal(validateFullName("Priya Nair"), "");

  assert.equal(validateTempRange(-25, -15), "");
  assert.notEqual(validateTempRange(-10, -20), "");
  assert.notEqual(validateTempRange("abc", -15), "");
});

test("companyEmail helpers normalize organization names and derive email prefixes", () => {
  const normalized = normalizeOrganizationName("Cryo Guard BioPharma Pvt Ltd");
  assert.equal(normalized, "cryo guard bio pharma");

  assert.equal(getOrganizationEmailPrefix("Cryo Guard BioPharma Ltd"), "cgbp");
  assert.equal(getOrganizationEmailPrefix("Moderna Inc"), "mode");
});

test("format helpers generate initials and readable delivery dates", () => {
  assert.equal(getInitials("Priya Nair"), "PN");
  assert.equal(getInitials(""), "CG");
  assert.equal(getInitials("", "AD"), "AD");

  assert.equal(formatDeliveryDate(""), "Date not set");
  assert.equal(formatDeliveryDate(null), "Date not set");

  const formatted = formatDeliveryDate("2026-08-15");
  assert.match(formatted, /15\s+Aug\s+2026/);
});

test("predictThermalBreach identifies safe, warning, and critical thermal trends", () => {
  const tooFew = predictThermalBreach([{ temp: -20 }, { temp: -19 }], -15);
  assert.equal(tooFew.riskLevel, "SAFE");
  assert.equal(tooFew.minutesToBreach, null);

  const stable = predictThermalBreach(
    [{ temp: -20 }, { temp: -20.1 }, { temp: -20.2 }, { temp: -20.3 }],
    -15
  );
  assert.equal(stable.riskLevel, "SAFE");
  assert.equal(stable.minutesToBreach, null);

  const warningTrend = predictThermalBreach(
    [{ temp: -20 }, { temp: -19.8 }, { temp: -19.6 }, { temp: -19.4 }],
    -5
  );
  assert.equal(warningTrend.riskLevel, "WARNING");
  assert.ok(warningTrend.minutesToBreach > 45);

  const risingFast = predictThermalBreach(
    [{ temp: -18 }, { temp: -16 }, { temp: -14 }, { temp: -12 }],
    -10
  );
  assert.equal(risingFast.riskLevel, "CRITICAL");
  assert.equal(risingFast.minutesToBreach, 1);
  assert.ok(risingFast.recommendedAction.length > 0);
});

test("statusConstants normalize receiver dispositions and driver completion states", () => {
  const pendingShipment = { status: "In Transit", tripStatus: "ACTIVE" };
  assert.equal(normalizeReceiverDisposition(pendingShipment), "PENDING");
  assert.equal(isShipmentActiveForReceiving(pendingShipment), true);
  assert.equal(isShipmentCompletedForDriver(pendingShipment), false);

  const completedWithPassedReport = { status: "Delivered", tripStatus: "COMPLETED" };
  assert.equal(
    normalizeReceiverDisposition(completedWithPassedReport, { status: "Passed" }),
    "ADMITTED"
  );
  assert.equal(
    isShipmentActiveForReceiving(completedWithPassedReport, { status: "Passed" }),
    false
  );
  assert.equal(isShipmentCompletedForDriver(completedWithPassedReport), true);

  assert.equal(
    normalizeReceiverDisposition(completedWithPassedReport, { status: "Rejected" }),
    "REJECTED"
  );
  assert.equal(
    normalizeReceiverDisposition(completedWithPassedReport, { status: "Quarantine Review" }),
    "QUARANTINED"
  );

  const quarantined = { receiverDisposition: "Quarantined" };
  assert.equal(normalizeReceiverDisposition(quarantined), "QUARANTINED");
  assert.equal(isShipmentActiveForReceiving(quarantined), false);
});

test("paginateItems slices arrays, computes bounds, and clamps invalid page numbers", () => {
  const items = Array.from({ length: 35 }, (_, idx) => `item-${idx + 1}`);

  const page2 = paginateItems(items, 2, 15);
  assert.equal(page2.currentPage, 2);
  assert.equal(page2.totalPages, 3);
  assert.equal(page2.totalItems, 35);
  assert.equal(page2.pageItems.length, 15);
  assert.equal(page2.pageItems[0], "item-16");
  assert.equal(page2.startIndex, 15);
  assert.equal(page2.endIndex, 30);

  const clampedHigh = paginateItems(items, 99, 15);
  assert.equal(clampedHigh.currentPage, 3);
  assert.equal(clampedHigh.pageItems.length, 5);
  assert.equal(clampedHigh.pageItems[4], "item-35");

  const empty = paginateItems([], 3, 10);
  assert.equal(empty.currentPage, 1);
  assert.equal(empty.totalPages, 1);
  assert.deepEqual(empty.pageItems, []);
});
