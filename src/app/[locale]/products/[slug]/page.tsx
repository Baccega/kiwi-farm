import { getStripeProduct } from "~/server/stripeQueries";
import { ProductBasketData } from "./_components/productBasketData";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "~/components/ui/carousel";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import CdnImage from "~/components/cdnImage";
import {
  getStripeIdFromSlug,
  isSlugValid,
  type ProductSlug,
} from "~/lib/products";
import ProductList from "../../_components/ProductList";
import { Suspense } from "react";
import { Skeleton } from "~/components/ui/skeleton";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isSlugValid(slug)) {
    return notFound();
  }

  // Checked slug validity above
  const stripeId = getStripeIdFromSlug(slug as ProductSlug);
  // const t = await getTranslations({ locale, namespace: "Metadata" });
  const product = await getStripeProduct(stripeId);

  if (product === null) {
    return notFound();
  }

  return {
    title: product.name,
    description: product.metadata?.[`${locale}_description`],
    alternates: {
      canonical: `/it/products/${slug}`,
      languages: {
        "it-IT": `/it/products/${slug}`,
        "en-US": `/en/products/${slug}`,
      },
    },
    openGraph: {
      images: product.images,
    },
  };
}

export default async function Page(props: {
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { locale, slug } = await props.params;
  setRequestLocale(locale);
  if (!isSlugValid(slug)) {
    return notFound();
  }

  // Checked slug validity above
  const stripeId = getStripeIdFromSlug(slug as ProductSlug);
  const product = await getStripeProduct(stripeId);
  const t = await getTranslations("Products");

  if (!product?.default_price || typeof product.default_price === "string")
    return notFound();

  return (
    <main
      className="gap-4 pt-header"
      itemType="https://schema.org/Product"
      itemScope
    >
      <section className="container relative flex h-full min-h-section flex-col gap-8 py-8 md:px-16">
        <meta itemProp="name" content={product.name} />
        <h1 className="px-4 text-3xl font-bold md:px-0">{product.name}</h1>
        <div className="flex h-full flex-col gap-8 md:flex-row">
          <figure className="relative h-80 w-full basis-80 px-12 md:min-w-96">
            <Carousel opts={{ loop: true, align: "start" }}>
              <CarouselContent>
                {product.metadata?.images?.split(",").map((image, index) => (
                  <CarouselItem key={index} className="relative h-80">
                    <CdnImage
                      src={image ?? "/placeholder.png"}
                      alt={product.name ?? ""}
                      fill={true}
                      sizes="24rem"
                      className="z-20 rounded-lg object-cover"
                    />
                    <link itemProp="image" href={image} />
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious />
              <CarouselNext />
            </Carousel>
          </figure>
          <div className="flex grow flex-col gap-4">
            <p className="">
              {product.metadata?.[`${locale}_description`]}
              <meta
                itemProp="description"
                content={
                  product.metadata?.[`${locale}_description`]
                }
              />
              <span
                itemProp="brand"
                itemType="https://schema.org/Brand"
                itemScope
              >
                <meta itemProp="name" content="Le Giumelle" />
              </span>
              <meta
                itemProp="itemCondition"
                content="https://schema.org/NewCondition"
              />
            </p>
            <ProductBasketData
              product={product}
              price={product.default_price}
            />
            <CdnImage
              src={"/logos/sqnpi-logo.png"}
              alt={"Sqnpi logo"}
              width={957}
              height={924}
              className="block w-28 object-cover pt-4"
            />
          </div>
        </div>
        <div className="pt-4">
          <h2 className="w-full text-2xl font-bold">{t("relatedProducts")}</h2>
          <div className="flex w-full flex-wrap gap-8 px-2 pt-8 md:gap-10">
            <Suspense
              fallback={[1, 2, 3, 4, 5, 6].map((id) => (
                <div key={id} className="flex flex-col space-y-3">
                  <Skeleton className="h-product w-product rounded-xl" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-product" />
                    <Skeleton className="h-4 w-product" />
                  </div>
                </div>
              ))}
            >
              <ProductList
                filter={(cur) => cur.id !== product.id}
                locale={locale}
              />
            </Suspense>
          </div>
        </div>
      </section>
    </main>
  );
}
