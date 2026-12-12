import { BASE_URL } from "../CONST";

export async function toggleFavoriteSpecialist(token, id) {
  const res = await fetch(`${BASE_URL}/users/favorites/toggle`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ specialistId: id }),
  });
  if (!res.ok) throw new Error("Failed to fetch favorite");
  return res.json();
}

export async function getAllFavoriteSpecialists(token) {
  const res = await fetch(`${BASE_URL}/users/favorites`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) throw new Error("Failed to fetch favorite");
  return res.json();
}

export async function getAllFavoriteSpecialistsIds(token) {
  const res = await fetch(`${BASE_URL}/users/favorites-ids`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) throw new Error("Failed to fetch favorite");
  return res.json();
}
