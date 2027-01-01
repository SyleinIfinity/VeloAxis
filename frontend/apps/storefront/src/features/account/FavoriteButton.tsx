import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { changeFavorite, listFavorites } from "./api";

export function FavoriteButton({ variantId }: { variantId?: string }) {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const client = useQueryClient();
  const key = ["favorites", user?.id];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => listFavorites(signal),
    enabled: Boolean(user),
  });
  const saved = query.data?.some((f) => f.variant_id === variantId) ?? false;
  const mutation = useMutation({
    mutationFn: () => changeFavorite(variantId!, !saved),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  return (
    <div className="favorite-control">
      <button
        className="button subtle favorite-toggle"
        type="button"
        aria-pressed={saved}
        disabled={
          !variantId ||
          isLoading ||
          mutation.isPending ||
          Boolean(user && !query.isSuccess)
        }
        onClick={() => {
          if (!user)
            navigate("/login", {
              state: { from: location.pathname + location.search },
            });
          else mutation.mutate();
        }}
      >
        <span aria-hidden="true">{saved ? "♥" : "♡"}</span>{" "}
        {saved ? "Đã yêu thích" : "Lưu yêu thích"}
      </button>
      {!variantId && <small>Chọn phiên bản để lưu yêu thích.</small>}
      {query.isError && (
        <p role="alert">
          Chưa tải được yêu thích.{" "}
          <button type="button" onClick={() => void query.refetch()}>
            Thử lại
          </button>
        </p>
      )}
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
    </div>
  );
}
