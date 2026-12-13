import { useMemo } from "react";
import SearchableSelect from "@shared/components/Dropdown/SearchableSelect.jsx";

/**
 * Searchable autocomplete selector for destination companies / facilities.
 * Filters live by facility/company name, ID, or city and prevents invalid selections.
 */
export default function SearchableDestinationSelect({
  facilities = [],
  companies = [],
  cargoType = "",
  value = "",
  onSelect,
  error = "",
}) {
  const enrichedOptions = useMemo(() => {
    const companyByCityOrCargo = new Map();
    companies.forEach((company) => {
      companyByCityOrCargo.set(
        `${String(company.sourceLocation || "").toLowerCase()}::${String(company.cargoCategory || "").toLowerCase()}`,
        company
      );
    });

    return facilities
      .filter((facility) => !cargoType || !facility.cargoType || facility.cargoType === cargoType)
      .map((facility) => {
        const matchedCompany =
          companies.find((c) => c.id === facility.companyId || c.id === facility.organizationId) ||
          companyByCityOrCargo.get(
            `${String(facility.location || "").toLowerCase()}::${String(facility.cargoType || "").toLowerCase()}`
          ) ||
          null;

        const facilityId = facility.id || facility.facilityId || facility.organizationId || "";
        const companyId = facility.companyId || matchedCompany?.id || facilityId;
        const companyName = facility.companyName || matchedCompany?.name || facility.organizationName || facility.name;

        return {
          ...facility,
          facilityId,
          companyId,
          companyName,
          searchHaystack: [
            facility.name,
            facility.organizationName,
            facilityId,
            companyName,
            companyId,
            facility.location,
            facility.auditorName,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase(),
        };
      });
  }, [facilities, companies, cargoType]);

  return (
    <SearchableSelect
      options={enrichedOptions}
      value={value}
      getOptionId={(opt) => opt.facilityId}
      getOptionLabel={(opt) => `${opt.name} (${opt.facilityId})`}
      getOptionHaystack={(opt) => opt.searchHaystack}
      placeholder="Search company / facility name, ID (e.g. FAC-PUN-001), or city..."
      ariaLabel="Search destination company or facility"
      emptyMessage={`No matching destination company or facility found for ${cargoType || "this cargo"}.`}
      error={error}
      onSelect={onSelect}
      renderSelectedMeta={(selected) => (
        <div className="form-text text-info mt-1">
          Selected: <strong>{selected.name}</strong> · ID: <code>{selected.facilityId}</code> · {selected.location} · Auditor: {selected.auditorName || "Assigned"}
        </div>
      )}
      renderOption={(option) => (
        <>
          <div className="d-flex justify-content-between align-items-center gap-2">
            <span className="fw-semibold">{option.name}</span>
            <span
              className="badge"
              style={{
                background: "rgba(56, 189, 248, 0.14)",
                color: "var(--cg-active-tab-text, #38bdf8)",
                border: "1px solid var(--cg-info-border, rgba(56, 189, 248, 0.3))",
              }}
            >
              {option.facilityId}
            </span>
          </div>
          <div className="small text-secondary mt-1">
            {option.location} · {option.cargoType || option.facilityType} · Auditor: {option.auditorName || "Unassigned"}
          </div>
        </>
      )}
    />
  );
}
