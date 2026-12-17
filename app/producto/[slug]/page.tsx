import { notFound } from "next/navigation";
import { products } from "../../catalog";
import Shop from "../../Shop";
type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return products.map(({ slug }) => ({ slug }));
}
async function getProduct({ params }: Props) {
  const { slug } = await params;
  return products.find((p) => p.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const p = await getProduct(props);
  return { title: p.name + " · " + p.detail + " | Volta", description: p.desc };
}
export default async function ProductPage(props: Props) {
  return <Shop product={await getProduct(props)} />;
}
