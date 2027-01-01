import { AccountProfileCard } from "@/components/profile/AccountProfileCard";

export default function OperatorProfilePage() {
  return (
    <AccountProfileCard
      expectedRole="operator"
      heading="Operator Profile"
      description="View and update your field operator account information."
    />
  );
}
