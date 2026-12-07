import { useEffect, useMemo, useRef, useState } from "react";

/**
 * Reusable searchable autocomplete selector for destination companies / facilities.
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
  const containerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);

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

  const selectedOption = useMemo(
    () => enrichedOptions.find((opt) => opt.facilityId === value) || null,
    [enrichedOptions, value]
  );

  const [query, setQuery] = useState("");

  useEffect(() => {
    if (selectedOption && !isOpen) {
      setQuery(`${selectedOption.name} (${selectedOption.facilityId})`);
    } else if (!value && !isOpen) {
      setQuery("");
    }
  }, [selectedOption, value, isOpen]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        if (selectedOption) {
          setQuery(`${selectedOption.name} (${selectedOption.facilityId})`);
        } else {
          setQuery("");
        }
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [selectedOption]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selectedOption && query === `${selectedOption.name} (${selectedOption.facilityId})`)) {
      return enrichedOptions;
    }
    return enrichedOptions.filter((opt) => opt.searchHaystack.includes(q));
  }, [enrichedOptions, query, selectedOption]);

  const handleChoose = (option) => {
    setIsOpen(false);
    setQuery(`${option.name} (${option.facilityId})`);
    onSelect(option);
  };

  const handleClear = () => {
    setQuery("");
    onSelect(null);
    setIsOpen(true);
  };

  return (
    <div ref={containerRef} className="position-relative">
      <div className="input-group">
        <span className="input-group-text">
          <i className="bi bi-search" aria-hidden="true" />
        </span>
        <input
          type="text"
          className={`form-control ${error ? "is-invalid" : ""}`}
          placeholder="Search company / facility name, ID (e.g. FAC-PUN-001), or city..."
          value={query}
          aria-label="Search destination company or facility"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
            if (value) {
              onSelect(null);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setIsOpen(false);
            }
          }}
        />
        {(query || value) && (
          <button
            type="button"
            className="btn btn-outline-secondary"
            aria-label="Clear destination selection"
            onClick={handleClear}
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        )}
      </div>

      {selectedOption && (
        <div className="form-text text-info mt-1">
          Selected: <strong>{selectedOption.name}</strong> · ID: <code>{selectedOption.facilityId}</code> · {selectedOption.location} · Auditor: {selectedOption.auditorName || "Assigned"}
        </div>
      )}

      {!selectedOption && error && (
        <div className="invalid-feedback d-block">{error}</div>
      )}

      {isOpen && (
        <div
          role="listbox"
          className="position-absolute start-0 end-0 mt-1 rounded shadow-lg overflow-auto"
          style={{
            zIndex: 1060,
            maxHeight: "220px",
            background: "#0f172a",
            border: "1px solid rgba(56, 189, 248, 0.35)",
          }}
        >
          {filteredOptions.length === 0 ? (
            <div className="p-3 small text-secondary text-center">
              No matching destination company or facility found for {cargoType || "this cargo"}.
            </div>
          ) : (
            filteredOptions.map((option) => {
              const isSelected = option.facilityId === value;
              return (
                <button
                  key={option.facilityId}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className="w-100 text-start btn btn-sm border-0 rounded-0 px-3 py-2"
                  style={{
                    background: isSelected ? "rgba(56, 189, 248, 0.18)" : "transparent",
                    color: "#f1f5f9",
                    borderBottom: "1px solid rgba(30, 41, 59, 0.8)",
                  }}
                  onClick={() => handleChoose(option)}
                >
                  <div className="d-flex justify-content-between align-items-center gap-2">
                    <span className="fw-semibold">{option.name}</span>
                    <span
                      className="badge"
                      style={{
                        background: "rgba(56, 189, 248, 0.14)",
                        color: "#38bdf8",
                        border: "1px solid rgba(56, 189, 248, 0.3)",
                      }}
                    >
                      {option.facilityId}
                    </span>
                  </div>
                  <div className="small text-secondary mt-1">
                    {option.location} · {option.cargoType || option.facilityType} · Auditor: {option.auditorName || "Unassigned"}
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
