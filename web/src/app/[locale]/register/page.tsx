import { RegisterForm } from '@/components/auth/register-form';

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const query = await searchParams;
  return <RegisterForm defaultTab={query.tab} />;
}
