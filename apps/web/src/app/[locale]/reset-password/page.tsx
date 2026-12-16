import { AccountRecoveryForm } from "@/components/account-recovery-form";

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <AccountRecoveryForm locale={locale === "fa" ? "fa" : "en"} mode="reset" />
  );
}
