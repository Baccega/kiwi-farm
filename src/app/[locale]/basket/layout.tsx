import {
  setRequestLocale,
} from "next-intl/server";

export default async function Layout(props: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await props.params;
  // Set locale for server components
  // https://next-intl-docs.vercel.app/docs/getting-started/app-router/with-i18n-routing#add-setRequestLocale-to-all-layouts-and-pages
  setRequestLocale(locale);

  return props.children;
}
