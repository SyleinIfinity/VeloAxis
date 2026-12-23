import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link } from "react-router";
import { getHomeCollections } from "../../features/catalog/api/repository";
import { lowestPricedVariant } from "../../features/catalog/model/catalog";
import { ProductCard, ProductImage } from "../../shared/ui/ProductCard";
import { ErrorState, Loading } from "../../shared/ui/States";

const categoryPhotos: Record<string, string> = {
  road: "/storefront/categories/road.jpg",
  mtb: "/storefront/categories/mtb.jpg",
  city: "/storefront/categories/city.jpg",
  helmet: "/storefront/categories/helmet.jpg",
  gear: "/storefront/categories/gear.jpg",
};

export function HomePage() {
  const collections = useQuery({
    queryKey: ["home-collections"],
    queryFn: ({ signal }) => getHomeCollections(signal),
  });

  useEffect(() => {
    document.title = "VeloAxis | Xe đạp và phụ kiện";
  }, []);

  return (
    <>
      <section className="home-hero">
        <img src="/storefront/home-hero.jpg" alt="" fetchPriority="high" />
        <div className="container home-hero-content">
          <div>
            <h1>
              Bứt phá
              <br />
              mọi cung đường
            </h1>
            <p>Khám phá xe đạp và phụ kiện cho hành trình của bạn.</p>
            <Link className="button primary" to="/products?kind=BIKE">
              Khám phá xe đạp <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <div className="container home-content">
        {collections.isPending && <Loading />}
        {collections.isError && (
          <ErrorState retry={() => void collections.refetch()} />
        )}
        {collections.data && collections.data.categories.length > 0 && (
          <section aria-labelledby="home-categories">
            <h2 id="home-categories">Khám phá theo danh mục</h2>
            <ul className="home-category-grid">
              {collections.data.categories.map((category) => (
                <li key={category.id}>
                  <Link
                    className="home-category"
                    to={`/products?${new URLSearchParams({ kind: category.kind, category_id: category.id })}`}
                  >
                    <ProductImage
                      src={categoryPhotos[category.id] ?? category.image}
                      alt=""
                    />
                    <span>
                      {category.kind === "BIKE"
                        ? `Xe đạp ${category.name.toLocaleLowerCase("vi-VN")}`
                        : category.name}
                      <span aria-hidden="true">↗</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {collections.data && collections.data.onSale.length > 0 && (
          <section aria-labelledby="home-sale">
            <div className="home-section-heading">
              <h2 id="home-sale">Sản phẩm đang giảm giá</h2>
              <Link to="/products?sale_only=true">
                Xem tất cả <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="product-grid home-product-grid">
              {collections.data.onSale.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  variantId={lowestPricedVariant(product.variants)?.id}
                  from="/products?sale_only=true"
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
