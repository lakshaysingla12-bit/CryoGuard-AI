import { fetchCollection, postResource } from "./cryoApi.js";
import { getOrganizationEmailPrefix, normalizeOrganizationName } from "../utils/companyEmail.js";

export const SESSION_KEY = "cryoguard_demo_session";
export const TOKEN_KEY = "cryoguard_token";
export const REGISTERED_USERS_KEY = "cryoguard_registered_accounts";

// Built-in 3 consistent demo accounts matching db.json:
export const DEMO_CREDENTIALS = {
  manager: {
    role: "manager",
    email: "mcpe@gmail.com",
    id: "cmgr-001",
    accountId: "MCPE-001",
    password: "password123",
    name: "Arvind Kapoor",
    companyId: "MCPE-001",
    companyName: "Mumbai Coastal Protein Exports",
    location: "Mumbai",
    sourceName: "Mumbai Frozen Foods Processing Plant",
  },
  worker: {
    role: "worker",
    email: "worker@example.com",
    id: "DR-MCPE-001-01",
    phone: "9876510000",
    password: "password123",
    name: "Priya Singh",
    companyId: "MCPE-001",
    companyName: "Mumbai Coastal Protein Exports",
    location: "Mumbai",
    companyManagerId: "cmgr-001",
    companyManagerName: "Arvind Kapoor",
    sourceName: "Mumbai Frozen Foods Processing Plant",
    vehicleId: "TRK-01",
    assignedShipmentId: "SHP-1021",
  },
  auditor: {
    role: "auditor",
    email: "pffd@gmail.com",
    id: "aud-001",
    password: "password123",
    name: "Kabir Anand",
    facilityId: "FAC-PUN-001",
    facilityName: "Pune Frozen Foods Distribution Hub",
    facilityType: "Cold-chain receiving facility",
    location: "Pune",
    designation: "Lead Receiving Quality Auditor",
    licenseNo: "LIC-QA-FAC-PUN-001",
  },
};

function getRegisteredAccounts() {
  try {
    return JSON.parse(localStorage.getItem(REGISTERED_USERS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveRegisteredAccount(user) {
  const existing = getRegisteredAccounts();
  const filtered = existing.filter((u) => u.email.toLowerCase() !== user.email.toLowerCase());
  filtered.push(user);
  localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(filtered));
}

async function readCollection(name) {
  try {
    const rows = await fetchCollection(name);
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

const normalize = (value) => String(value || "").trim().toLowerCase();
const normalizePhone = (value) => String(value || "").replace(/\D/g, "").slice(-10);
const matchesPhone = (phone, identifier) =>
  /^[+\d\s().-]+$/.test(String(identifier || "").trim()) &&
  normalizePhone(identifier).length === 10 &&
  normalizePhone(phone) === normalizePhone(identifier);

function getOrganizationAcronym(organizationName) {
  const words = normalizeOrganizationName(organizationName).split(/\s+/).filter(Boolean);
  let acronym = (words.length > 1
    ? words.map((word) => word[0]).join("")
    : (words[0] || "CG").slice(0, 4)
  ).replace(/[^a-z]/g, "").toUpperCase().slice(0, 4);
  if (acronym.length < 2) acronym = `${acronym}CG`.slice(0, 2);
  return acronym;
}

function generateCompanyId(organizationName, records) {
  const acronym = getOrganizationAcronym(organizationName);
  const reservedIds = new Set(records.flatMap((record) => [
    record.id,
    record.companyId,
    record.accountId,
    record.facilityId,
  ]).map(normalize).filter(Boolean));

  for (let sequence = 1; sequence <= 999; sequence += 1) {
    const companyId = `${acronym}-${String(sequence).padStart(3, "0")}`;
    if (!reservedIds.has(normalize(companyId))) return companyId;
  }
  throw new Error(`Could not generate a unique ${acronym} company ID. Please contact support.`);
}

function generateOrganizationAccountId(organizationName, accounts) {
  const words = normalizeOrganizationName(organizationName).split(/\s+/).filter(Boolean);
  let acronym = (words.length > 1
    ? words.map((word) => word[0]).join("")
    : (words[0] || "CG").slice(0, 3)
  ).replace(/[^a-z]/g, "").toUpperCase().slice(0, 4);
  if (acronym.length < 2) acronym = `${acronym}CG`.slice(0, 2);

  const reservedIds = new Set([
    ...Object.values(DEMO_CREDENTIALS).flatMap((account) => [account.id, account.accountId]),
    ...accounts.flatMap((account) => [account.id, account.accountId, account.companyId, account.facilityId]),
  ].map(normalize).filter(Boolean));
  const suffixLength = 8 - acronym.length;
  const suffixLimit = 10 ** suffixLength;

  for (let attempt = 0; attempt < 10000; attempt += 1) {
    const suffix = Math.floor(Math.random() * suffixLimit).toString().padStart(suffixLength, "0");
    const accountId = `${acronym}${suffix}`;
    if (!reservedIds.has(normalize(accountId))) return accountId;
  }
  throw new Error("Could not generate a unique account ID. Please try again.");
}

export function saveSession(role, user) {
  const cleanRole = String(role || user.role || "").toLowerCase();
  const { managerId: _legacyManagerId, ...cleanUser } = user;
  const sessionUser = cleanRole === "manager"
    ? { ...cleanUser, accountId: user.companyId || user.accountId || user.id }
    : cleanUser;
  localStorage.setItem(SESSION_KEY, JSON.stringify({ role: cleanRole, accountId: sessionUser.accountId || sessionUser.id, user: sessionUser }));
  const scope = cleanRole === "auditor" ? `facility:${sessionUser.facilityId || sessionUser.id}` : `company:${sessionUser.companyId || sessionUser.id}`;
  localStorage.setItem(TOKEN_KEY, `demo-token:${sessionUser.id}:${scope}`);
  return `/portals/${cleanRole}/index.html`;
}

export async function loginWithDemoAccount(roleOrOptions, rawIdentifier, rawPassword) {
  let role = "";
  let identifier = "";
  let password = "";

  if (typeof roleOrOptions === "object" && roleOrOptions !== null) {
    role = roleOrOptions.role;
    identifier = roleOrOptions.identifier || roleOrOptions.email;
    password = roleOrOptions.password;
  } else {
    role = roleOrOptions;
    identifier = rawIdentifier;
    password = rawPassword;
  }

  const cleanRole = normalize(role);
  const key = normalize(identifier);

  if (!cleanRole) throw new Error("Please select your role (Manager, Auditor, or Driver).");
  if (!key) throw new Error(cleanRole === "worker" ? "Enter your account ID or mobile number." : "Enter your account ID or email.");

  // Check 1: Check Registered Users in LocalStorage
  const registered = getRegisteredAccounts();
  const regUser = registered.find(
    (u) => (normalize(u.role) === cleanRole || (cleanRole === "worker" && normalize(u.role) === "driver")) && (
      normalize(u.email) === key || normalize(u.id) === key || normalize(u.accountId) === key ||
      (cleanRole === "manager" && normalize(u.companyId) === key) ||
      (cleanRole === "worker" && matchesPhone(u.phone, key))
    )
  );

  if (regUser) {
    if (password && regUser.password && regUser.password !== password) {
      throw new Error("Incorrect password for this account.");
    }
    return saveSession(cleanRole, regUser);
  }

  // Check 2: Built-in 3 Demo Accounts
  const demoAccount = DEMO_CREDENTIALS[cleanRole];
  if (
    demoAccount &&
    (normalize(demoAccount.email) === key ||
      normalize(demoAccount.id) === key ||
      normalize(demoAccount.accountId) === key ||
      (cleanRole === "worker" && matchesPhone(demoAccount.phone, key)) ||
      key === cleanRole)
  ) {
    if (password && password !== "password123" && password !== demoAccount.password) {
      throw new Error("Incorrect password. Demo password is: password123");
    }
    return saveSession(cleanRole, demoAccount);
  }

  // Check 3: Check db.json via API
  if (cleanRole === "manager") {
    const managers = await readCollection("companyManagers");
    const companies = await readCollection("companies");
    const manager = managers.find((entry) =>
      [entry.accountId, entry.companyId, entry.id, entry.email, ...(entry.aliasEmails || [])].some((val) => normalize(val) === key)
    );
    if (manager) {
      if (password && manager.password && manager.password !== password && password !== "password123") {
        throw new Error("Incorrect password. Demo password is: password123");
      }
      const company = companies.find((entry) => entry.id === manager.companyId) || {
        id: manager.companyId || "CMP-001",
        name: manager.companyName || "Cold Chain Logistics Ltd",
      };
      return saveSession("manager", {
        ...manager,
        role: "Manager",
        companyId: company.id,
        companyName: company.name,
      });
    }
  }

  if (cleanRole === "worker") {
    const users = await readCollection("users");
    const worker = users.find(
      (entry) =>
        ["worker", "driver"].includes(normalize(entry.role)) &&
        ([entry.id, entry.accountId, entry.email].some((val) => normalize(val) === key) ||
          matchesPhone(entry.phone, key))
    );
    if (worker) {
      if (password && worker.password && worker.password !== password && password !== "password123") {
        throw new Error("Incorrect password. Demo password is: password123");
      }
      return saveSession("worker", worker);
    }
  }

  if (cleanRole === "auditor") {
    const users = await readCollection("users");
    const auditor = users.find(
      (entry) =>
        normalize(entry.role) === "auditor" &&
        [entry.accountId, entry.id, entry.facilityId, entry.email, ...(entry.aliasEmails || [])].some((val) => normalize(val) === key)
    );
    if (auditor) {
      if (password && auditor.password && auditor.password !== password && password !== "password123") {
        throw new Error("Incorrect password. Demo password is: password123");
      }
      const facilities = await readCollection("facilities");
      const facility = facilities.find((entry) => entry.id === (auditor.facilityId || auditor.id)) || {
        id: auditor.facilityId || auditor.id || "FAC-001",
        name: auditor.facilityName || "Regional Receiving Cold Store",
      };
      return saveSession("auditor", {
        ...auditor,
        role: "Auditor",
        facilityId: facility.id,
        facilityName: facility.name,
        facilityType: facility.type || facility.facilityType || "Cold-chain receiving facility",
      });
    }
  }

  // Check 4: Offline fallback only for exact demo shortcut identifiers
  if (key === "manager" && cleanRole === "manager") return saveSession("manager", DEMO_CREDENTIALS.manager);
  if (key === "worker" && cleanRole === "worker") return saveSession("worker", DEMO_CREDENTIALS.worker);
  if (key === "auditor" && cleanRole === "auditor") return saveSession("auditor", DEMO_CREDENTIALS.auditor);

  throw new Error(`Account "${identifier}" not found for role "${role}". Check your email/ID or sign up.`);
}

export async function registerNewAccount(formData) {
  const role = normalize(formData.role);
  if (!role || !["manager", "auditor"].includes(role)) {
    throw new Error("Drivers cannot create accounts. Sign in with the account ID or mobile number provided by your manager.");
  }
  if (!formData.fullName || formData.fullName.trim().length < 2) {
    throw new Error("Please enter your full name.");
  }

  const isOrganizationRole = role === "manager" || role === "auditor";
  const organizationName = role === "manager"
    ? formData.companyName
    : role === "auditor" ? formData.facilityName : "";
  if (isOrganizationRole && (!organizationName || organizationName.trim().length < 2)) {
    throw new Error(role === "manager"
      ? "Please enter your company name."
      : "Please enter the receiving facility name.");
  }
  if (!formData.password || formData.password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }
  if (formData.phone && !/^\d{10}$/.test(formData.phone)) {
    throw new Error("Contact phone must contain exactly 10 digits.");
  }
  const accountEmail = normalize(formData.email);
  if (!/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i.test(accountEmail)) {
    throw new Error("Please enter a valid email address.");
  }
  if (isOrganizationRole) {
    const requiredPrefix = getOrganizationEmailPrefix(organizationName);
    if (requiredPrefix && !accountEmail.split("@")[0].startsWith(requiredPrefix)) {
      throw new Error(`Organization email must start with ${requiredPrefix.toUpperCase()}.`);
    }
  }

  const existingAccounts = getRegisteredAccounts();
  const [dbUsers, dbManagers, dbCompanies] = await Promise.all([
    readCollection("users"),
    readCollection("companyManagers"),
    readCollection("companies"),
  ]);
  const remoteAccounts = [...dbManagers, ...dbUsers, ...dbCompanies];

  if (isOrganizationRole) {
    const normalizedOrganization = normalizeOrganizationName(organizationName);
    const isSameOrganizationAccount = (account) => {
      const sameRole = role === "manager"
        ? normalize(account.role).includes("manager")
        : normalize(account.role) === "auditor";
      const accountOrganization = role === "manager" ? account.companyName : account.facilityName;
      return sameRole && normalizeOrganizationName(accountOrganization) === normalizedOrganization;
    };

    if (existingAccounts.some(isSameOrganizationAccount)) {
      throw new Error(role === "manager"
        ? "An account already exists for this company. Please sign in with its email or account ID."
        : "An auditor account already exists for this facility. Please sign in with its email or account ID.");
    }
    if (remoteAccounts.some(isSameOrganizationAccount)) {
      throw new Error(role === "manager"
        ? "A manager account already exists for this company. Please sign in instead."
        : "An auditor account already exists for this facility. Please sign in instead.");
    }
  }

  const emailIsUsed =
    existingAccounts.some((account) => normalize(account.email) === accountEmail) ||
    remoteAccounts.some((account) =>
      normalize(account.email) === accountEmail ||
      (account.aliasEmails || []).some((email) => normalize(email) === accountEmail)
    );
  if (emailIsUsed) {
    throw new Error(role === "manager"
      ? "This email address is already in use."
      : role === "auditor"
        ? "This email address is already in use."
        : "An account with this email address already exists.");
  }

  const stamp = Date.now().toString(36).toUpperCase();
  const companyId = role === "manager"
    ? generateCompanyId(organizationName, [...existingAccounts, ...remoteAccounts])
    : "";
  const accountId = role === "manager"
    ? companyId
    : isOrganizationRole ? generateOrganizationAccountId(organizationName, [...existingAccounts, ...remoteAccounts]) : "";
  let newUser;

  if (role === "manager") {
    const newId = "cmgr-reg-" + stamp.toLowerCase();
    const companyName = formData.companyName.trim();
    const location = formData.location || "Mumbai";
    const sourceName = (formData.sourceName || "").trim() || companyName + " Dispatch Hub";
    const sourceAddress = (formData.sourceAddress || "").trim();

    newUser = {
      id: newId,
      accountId,
      name: formData.fullName.trim(),
      email: accountEmail,
      password: formData.password,
      role: "Manager",
      companyId,
      companyName,
      location,
      sourceName,
      sourceAddress,
      cargoCategory: formData.cargoCategory || "Pharmaceuticals & Vaccines",
      status: "Active",
      phone: formData.phone || "",
      createdAt: new Date().toISOString(),
    };

    const avatar = newUser.name.split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
    await Promise.all([
      postResource("companies", {
        id: companyId,
        accountId,
        name: companyName,
        email: accountEmail,
        sourceLocation: location,
        sourceName,
        sourceAddress,
        cargoCategory: newUser.cargoCategory,
      }, "companies"),
      postResource("companyManagers", newUser, "companyManagers"),
      postResource("myProfile", {
        id: `profile-${newId}`,
        userId: newId,
        accountId,
        name: newUser.name,
        email: newUser.email,
        role: "Manager",
        team: companyName,
        status: "Active",
        location,
        phone: newUser.phone,
        avatar,
        companyId,
        companyName,
      }, "myProfile"),
    ]);
  } else {
    const newId = "aud-reg-" + stamp.toLowerCase();
    const facilityId = "FAC-" + stamp;
    const facilityName = formData.facilityName.trim();
    const facilityType = formData.facilityType || "Hospital";
    const location = formData.location || "Delhi";

    newUser = {
      id: newId,
      accountId,
      name: formData.fullName.trim(),
      email: accountEmail,
      password: formData.password,
      role: "Auditor",
      facilityId,
      facilityName,
      facilityType,
      location,
      licenseNo: (formData.licenseNo || "").trim() || "LIC-QA-" + facilityId,
      designation: (formData.designation || "").trim() || "Lead Receiving Quality Inspector",
      status: "Active",
      phone: formData.phone || "",
      createdAt: new Date().toISOString(),
    };

    await postResource("facilities", {
      id: facilityId,
      accountId,
      name: facilityName,
      email: accountEmail,
      type: facilityType,
      location,
      auditorName: newUser.name,
    }, "facilities");
  }

  saveRegisteredAccount(newUser);

  await postResource("users", newUser, "users");

  const portalPath = saveSession(role, newUser);
  return { success: true, portalPath, user: newUser };
}

export function readDemoSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    return null;
  }
}

export function clearDemoSession() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(TOKEN_KEY);
}
