import ProfileView from "@auditor/components/ProfileView.jsx";
import { useAuditor } from "@auditor/context/AuditorContext.jsx";

export default function ProfilePage() {
  const {
    profile,
    handleUpdateProfile,
    addToast,
    logAudit,
  } = useAuditor();

  return (
    <ProfileView
      profile={profile}
      onUpdateProfile={handleUpdateProfile}
      onToast={addToast}
      onAddAuditLog={logAudit}
    />
  );
}