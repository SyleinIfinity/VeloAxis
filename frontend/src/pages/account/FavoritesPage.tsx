import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useOutletContext } from "react-router";
import type { UserMe } from "../../features/auth/api";
import { changeFavorite, listFavorites } from "../../features/account/api";
import { money } from "../../features/catalog/model/catalog";
import { ProductImage, StockBadge } from "../../shared/ui/ProductCard";
import { ErrorState, Loading } from "../../shared/ui/States";
import "../../features/account/account-modules.css";

export function FavoritesPage() {
  const user = useOutletContext<UserMe>();
  const client = useQueryClient();
  const key = ["favorites", user.id];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => listFavorites(signal),
  });
  const mutation = useMutation({
    mutationFn: (id: string) => changeFavorite(id, false),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  useEffect(() => {
    document.title = "Sản phẩm yêu thích | VeloAxis";
  }, []);
  return (
    <>
      <h1 className="account-heading">Sản phẩm yêu thích</h1>
      {mutation.isError && (
        <p role="alert" className="form-alert">
          {mutation.error.message}
        </p>
      )}
      {query.isPending ? (
        <Loading label="Đang tải yêu thích" />
      ) : query.isError ? (
        <ErrorState
          title="Chưa tải được yêu thích"
          retry={() => void query.refetch()}
        />
      ) : !query.data.length ? (
        <section className="favorites-empty">
          <span aria-hidden="true">♡</span>
          <h2>Bạn chưa lưu sản phẩm nào</h2>
          <Link className="button primary" to="/products">
            Khám phá sản phẩm
          </Link>
        </section>
      ) : (
        <div className="favorites-grid">
          {query.data.map((favorite) => (
            <article className="favorite-card" key={favorite.variant_id}>
              <Link
                to={`/products/${encodeURIComponent(favorite.product_slug)}?${new URLSearchParams({ variant_id: favorite.variant_id })}`}
              >
                <ProductImage
                  src={favorite.image}
                  alt={favorite.product_name}
                />
                <h2>{favorite.product_name}</h2>
              </Link>
              <p>
                {[favorite.color, favorite.size].filter(Boolean).join(" · ")}
              </p>
              <strong>{money(favorite.unit_price)}</strong>
              {favorite.list_price > favorite.unit_price && (
                <del>{money(favorite.list_price)}</del>
              )}
              <StockBadge inStock={favorite.in_stock} />
              <button
                type="button"
                className="button subtle"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate(favorite.variant_id)}
              >
                Bỏ yêu thích
                <span className="sr-only"> {favorite.product_name}</span>
              </button>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
