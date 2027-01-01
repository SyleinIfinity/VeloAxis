import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useOutletContext } from "react-router";
import type { UserMe } from "../../features/auth/api";
import { changeFavorite, listFavorites } from "../../features/account/api";
import {
  catalogRepository,
  isLocalCatalog,
} from "../../features/catalog/api/repository";
import { money } from "@veloaxis/domain/catalog";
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
  const ids = query.data?.map((favorite) => favorite.variant_id) ?? [];
  const catalog = useQuery({
    queryKey: ["catalog", "favorites", ids],
    enabled: !isLocalCatalog && ids.length > 0,
    queryFn: ({ signal }) => catalogRepository.variants(ids, signal),
  });
  const available = new Map(
    catalog.data?.map((entry) => [entry.variant.id, entry]),
  );
  const [removed, remember] = useState<string>();
  const mutation = useMutation({
    mutationFn: ({ id, save }: { id: string; save: boolean }) =>
      changeFavorite(id, save),
    onSuccess: async (_, action) => {
      remember(action.save ? undefined : action.id);
      await client.invalidateQueries({ queryKey: key });
    },
  });
  useEffect(() => {
    document.title = "Sản phẩm yêu thích | VeloAxis";
  }, []);
  return (
    <>
      <h1 className="account-heading">Sản phẩm yêu thích</h1>
      {removed && (
        <p role="status">
          Đã bỏ lưu.{" "}
          <button
            className="button subtle"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate({ id: removed, save: true })}
          >
            Hoàn tác
          </button>
        </p>
      )}
      {mutation.isError && (
        <p role="alert" className="form-alert">
          {mutation.error.message}
        </p>
      )}
      {query.isPending ||
      (!isLocalCatalog && ids.length > 0 && catalog.isPending) ? (
        <Loading label="Đang tải yêu thích" />
      ) : query.isError || catalog.isError ? (
        <ErrorState
          title="Chưa tải được yêu thích"
          retry={() => {
            void query.refetch();
            if (!isLocalCatalog && ids.length) void catalog.refetch();
          }}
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
          {query.data.map((saved) => {
            const current = available.get(saved.variant_id);
            const visible = isLocalCatalog || !!current;
            const favorite = current
              ? {
                  ...saved,
                  product_slug: current.product.slug,
                  product_name: current.product.name,
                  color: current.variant.color,
                  size: current.variant.size,
                  image: current.variant.image,
                  unit_price: current.variant.price,
                  list_price: current.variant.listPrice,
                  in_stock: current.variant.inStock,
                }
              : saved;
            return (
              <article className="favorite-card" key={favorite.variant_id}>
                {visible ? (
                  <Link
                    to={`/products/${encodeURIComponent(favorite.product_slug)}?${new URLSearchParams({ variant_id: favorite.variant_id })}`}
                  >
                    <ProductImage
                      src={favorite.image}
                      alt={favorite.product_name}
                    />
                    <h2>{favorite.product_name}</h2>
                  </Link>
                ) : (
                  <h2>{favorite.product_name} · Không còn bán</h2>
                )}
                <p>
                  {[favorite.color, favorite.size].filter(Boolean).join(" · ")}
                </p>
                {visible && <strong>{money(favorite.unit_price)}</strong>}
                {visible && favorite.list_price > favorite.unit_price && (
                  <del>{money(favorite.list_price)}</del>
                )}
                <StockBadge inStock={visible && favorite.in_stock} />
                <button
                  type="button"
                  className="button subtle"
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({ id: favorite.variant_id, save: false })
                  }
                >
                  Bỏ yêu thích
                  <span className="sr-only"> {favorite.product_name}</span>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
