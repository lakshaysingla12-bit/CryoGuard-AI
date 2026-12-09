import { useState } from "react";
import { UserRound } from "lucide-react";
import { useWorker } from "../../context/WorkerContext";

function WorkerHeader() {
  const {
    worker,
    updateWorker,
  } = useWorker();

  const [showProfile, setShowProfile] = useState(false);

  const [editName, setEditName] = useState(worker.name);
  const [editEmail, setEditEmail] = useState(worker.email);
  const [editPhone, setEditPhone] = useState(worker.phone);
  const [errors, setErrors] = useState({});

const handleSave = () => {
  const name = editName.trim();
  const email = editEmail.trim();
  const phone = editPhone.trim();

  const newErrors = {};

  if (!name) {
    newErrors.name = "Name is required.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    newErrors.email = "Enter a valid email address.";
  }

  if (!/^\d{10}$/.test(phone)) {
    newErrors.phone = "Phone must contain exactly 10 digits.";
  }

  setErrors(newErrors);

  if (Object.keys(newErrors).length > 0) {
    return;
  }

  updateWorker({ name, email, phone });
  setShowProfile(false);
};


  const handleCancel = () => {
  setEditName(worker.name);
  setEditEmail(worker.email);
  setEditPhone(worker.phone);
  setErrors({});
  setShowProfile(false);
};


  return (
    <>
      <div className="worker-header" style={{ marginBottom: "16px" }}>
        <div className="worker-title">
          <h1 className="cg-page-title">Driver Cockpit</h1>
        </div>

        <div className="worker-profile">
          <button
            className="profile-button"
            aria-label={`Edit Driver Profile for ${worker.name}`}
            onClick={() => {
              setEditName(worker.name);
              setEditEmail(worker.email);
              setEditPhone(worker.phone);
              setErrors({});
              setShowProfile(true);
            }}
          >
            <UserRound size={17} aria-hidden="true" />
            <span>Edit Driver Profile</span>
          </button>
        </div>
      </div>


      {/* Profile Modal */}

      {showProfile && (
        <div className="profile-overlay">

          <div className="profile-modal">

            <div className="profile-modal-header">

              <div>
                <h2>
                  My Profile
                </h2>

                <p>View and update your driver details.</p>
              </div>

              <button
                className="close-profile"
                onClick={handleCancel}
              >
                ×
              </button>

            </div>


            <div className="profile-avatar">
              <UserRound size={30} aria-hidden="true" />
            </div>


            
<div className="profile-form">

  {/* Full Name */}
  <label>
    Full Name

    <input
      type="text"
      value={editName}
      onChange={(e) => {
        setEditName(e.target.value);
        setErrors((prev) => ({ ...prev, name: "" }));
      }}
    />

    {errors.name && (
      <p className="field-error">{errors.name}</p>
    )}
  </label>

  {/* Email */}
  <label>
    Email

    <input
      type="email"
      value={editEmail}
      onChange={(e) => {
        setEditEmail(e.target.value);
        setErrors((prev) => ({ ...prev, email: "" }));
      }}
    />

    {errors.email && (
      <p className="field-error">{errors.email}</p>
    )}
  </label>

  {/* Phone */}
  <label>
    Phone

    <input
      type="tel"
      value={editPhone}
      onChange={(e) => {
        setEditPhone(e.target.value);
        setErrors((prev) => ({ ...prev, phone: "" }));
      }}
    />

    {errors.phone && (
      <p className="field-error">{errors.phone}</p>
    )}
  </label>

</div>



            <div className="profile-actions">

              <button
                className="cancel-profile"
                onClick={handleCancel}
              >
                Cancel
              </button>

              <button
                className="save-profile"
                onClick={handleSave}
              >
                Save Changes
              </button>

            </div>

          </div>

        </div>
      )}

    </>
  );
}

export default WorkerHeader;
