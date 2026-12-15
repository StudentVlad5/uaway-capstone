import Cookies from "js-cookie";
import { BASE_URL } from "../CONST";

export const refreshUserProfile = async (token) => {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/profile/user`, {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Не вдалося завантажити профіль.");
  }

  return res.json();
};

export const updateUserProfile = async (formData, token) => {
  const accessToken = token || Cookies.get("accessToken");

  const res = await fetch(`${BASE_URL}/profile/user`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(formData),
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Помилка збереження профілю");
  }

  return res.json();
};

export const uploadUserAvatar = async (avatarFile, token) => {
  const accessToken = token || Cookies.get("accessToken");
  const uploadData = new FormData();
  uploadData.append("avatar", avatarFile);

  const res = await fetch(`${BASE_URL}/profile/avatar`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: uploadData,
  });

  if (!res.ok) {
    if (res.status === 401) Cookies.remove("accessToken");
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.message || "Помилка завантаження фото");
  }

  return res.json();
};
