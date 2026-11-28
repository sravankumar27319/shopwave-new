import { safeFetchWithAuth, getAccessToken, performTokenRefresh } from "./authApi.js";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
// ---------------------------------------------------------------------------
// PRODUCTS & CATEGORIES API (Public)
// ---------------------------------------------------------------------------
export async function getProducts(params = {}) {
  const query = new URLSearchParams();
  if (params.page) query.append("page", params.page);
  if (params.limit) query.append("limit", params.limit);
  if (params.category && params.category !== "all") query.append("category", params.category);
  if (params.search) query.append("search", params.search);
  if (params.minPrice !== undefined && params.minPrice !== "") query.append("minPrice", params.minPrice);
  if (params.maxPrice !== undefined && params.maxPrice !== "") query.append("maxPrice", params.maxPrice);
  if (params.minRating) query.append("minRating", params.minRating);
  if (params.inStock !== undefined && params.inStock !== "") query.append("inStock", params.inStock);
  if (params.sortBy) query.append("sortBy", params.sortBy);
  if (params.sort) query.append("sort", params.sort);

  const queryString = query.toString() ? `?${query.toString()}` : "";
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/products${queryString}`,
    { method: "GET" },
    "Failed to load products."
  );
}

export async function getProductById(idOrSlug) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/products/${encodeURIComponent(idOrSlug)}`,
    { method: "GET" },
    "Failed to load product details."
  );
}

export async function getCategories() {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/categories`,
    { method: "GET" },
    "Failed to load categories."
  );
}

// ---------------------------------------------------------------------------
// ADDRESS API (Protected)
// ---------------------------------------------------------------------------
export async function getAddresses(token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/addresses`,
    {
      method: "GET",
      token,
    },
    "Failed to load delivery addresses."
  );
}

export async function createAddress(data, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/addresses`,
    {
      method: "POST",
      token,
      body: JSON.stringify(data),
    },
    "Failed to add address."
  );
}

export async function updateAddress(id, data, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/addresses/${id}`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify(data),
    },
    "Failed to update address."
  );
}

export async function deleteAddress(id, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/addresses/${id}`,
    {
      method: "DELETE",
      token,
    },
    "Failed to delete address."
  );
}

export async function setDefaultAddress(id, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/addresses/${id}/default`,
    {
      method: "PATCH",
      token,
    },
    "Failed to set default address."
  );
}

// ---------------------------------------------------------------------------
// CHECKOUT & ORDERS API (Protected)
// ---------------------------------------------------------------------------
export async function checkout(payload, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/checkout`,
    {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    },
    "Failed to create order."
  );
}

export async function getOrders(token, page = 1) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/orders?page=${page}&limit=10`,
    {
      method: "GET",
      token,
    },
    "Failed to load orders."
  );
}

export async function getOrderById(id, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/orders/${id}`,
    {
      method: "GET",
      token,
    },
    "Failed to load order details."
  );
}

export async function cancelOrder(id, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/orders/${id}/cancel`,
    {
      method: "POST",
      token,
    },
    "Failed to cancel order."
  );
}

export async function requestOrderReturn(id, reason, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/orders/${id}/return`,
    {
      method: "POST",
      token,
      body: JSON.stringify({ reason }),
    },
    "Failed to submit return request."
  );
}

// ---------------------------------------------------------------------------
// PAYMENT API (Protected)
// ---------------------------------------------------------------------------
export async function createPayment(orderId, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/payments/create`,
    {
      method: "POST",
      token,
      body: JSON.stringify({ orderId }),
    },
    "Failed to initialize payment session."
  );
}

export async function getPaymentStatus(orderId, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/payments/${orderId}`,
    {
      method: "GET",
      token,
    },
    "Failed to get payment status."
  );
}

export async function verifyPayment(payload, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/payments/verify`,
    {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    },
    "Payment verification failed."
  );
}

export async function failPayment(payload, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/payments/fail`,
    {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    },
    "Failed to update payment status."
  );
}

// ---------------------------------------------------------------------------
// REVIEWS API
// ---------------------------------------------------------------------------
export async function getProductReviews(productId) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/products/${productId}/reviews`,
    {
      method: "GET",
    },
    "Failed to load reviews."
  );
}

export async function createReview(productId, data, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/products/${productId}/reviews`,
    {
      method: "POST",
      token,
      body: JSON.stringify(data),
    },
    "Failed to submit review."
  );
}

export async function deleteReview(id, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/reviews/${id}`,
    {
      method: "DELETE",
      token,
    },
    "Failed to delete review."
  );
}

// ---------------------------------------------------------------------------
// ADMIN PRODUCT & CLOUDINARY IMAGE API (Protected: ADMIN)
// ---------------------------------------------------------------------------
function uploadFormDataWithProgress(url, { method = "POST", formData, token, onProgress }, isRetry = false) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.withCredentials = true;

    const activeToken = token || getAccessToken();
    if (activeToken) {
      xhr.setRequestHeader("Authorization", `Bearer ${activeToken}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === "function") {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent);
      }
    };

    xhr.onload = async () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // Non-JSON response
      }

      if (xhr.status === 401 && !isRetry) {
        try {
          const newToken = await performTokenRefresh();
          if (newToken) {
            const retried = await uploadFormDataWithProgress(
              url,
              { method, formData, token: newToken, onProgress },
              true
            );
            resolve(retried);
            return;
          }
        } catch {
          // Fall through to error handling
        }
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        const message = data?.message || "Image upload failed. Please try again.";
        const err = new Error(message);
        err.status = xhr.status;
        err.data = data;
        reject(err);
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading image. Please try again."));
    };

    xhr.send(formData);
  });
}

export async function createAdminProduct(data, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/products`,
    {
      method: "POST",
      token,
      body: JSON.stringify(data),
    },
    "Failed to create product."
  );
}

export async function getProductImages(productId) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/images`,
    { method: "GET" },
    "Failed to load product images."
  );
}

export async function uploadProductImage(productId, file, { isPrimary = false, onProgress } = {}, token) {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("isPrimary", String(Boolean(isPrimary)));

  return uploadFormDataWithProgress(
    `${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/images`,
    { method: "POST", formData, token, onProgress }
  );
}

export async function uploadProductImages(productId, files, { isPrimary = false, onProgress } = {}, token) {
  const formData = new FormData();
  for (const file of files) {
    formData.append("images", file);
  }
  formData.append("isPrimary", String(Boolean(isPrimary)));

  return uploadFormDataWithProgress(
    `${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/images/batch`,
    { method: "POST", formData, token, onProgress }
  );
}

export async function setPrimaryProductImage(productId, imageId, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}/primary`,
    {
      method: "PATCH",
      token,
    },
    "Failed to set primary image."
  );
}

export async function replaceProductImage(productId, imageId, file, { onProgress } = {}, token) {
  const formData = new FormData();
  formData.append("image", file);

  return uploadFormDataWithProgress(
    `${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}`,
    { method: "PUT", formData, token, onProgress }
  );
}

export async function deleteProductImage(productId, imageId, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}`,
    {
      method: "DELETE",
      token,
    },
    "Failed to delete image."
  );
}

export async function reorderProductImages(productId, imageIds, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/products/${encodeURIComponent(productId)}/images/reorder`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify({ imageIds }),
    },
    "Failed to reorder product images."
  );
}

// ---------------------------------------------------------------------------
// INVENTORY & STOCK AVAILABILITY API
// ---------------------------------------------------------------------------
export async function checkProductAvailability(productId) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/inventory/availability/${encodeURIComponent(productId)}`,
    { method: "GET" },
    "Failed to check product availability."
  );
}

export async function checkBatchAvailability(productIds) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/inventory/availability/batch`,
    {
      method: "POST",
      body: JSON.stringify({ productIds }),
    },
    "Failed to validate cart availability."
  );
}

export async function getAdminInventory(params = {}, token) {
  const query = new URLSearchParams();
  if (params.page) query.append("page", params.page);
  if (params.limit) query.append("limit", params.limit);
  if (params.search) query.append("search", params.search);
  if (params.filter) query.append("filter", params.filter);
  const qs = query.toString() ? `?${query.toString()}` : "";

  return safeFetchWithAuth(
    `${API_BASE_URL}/api/inventory/admin${qs}`,
    { method: "GET", token },
    "Failed to load inventory."
  );
}

export async function adjustAdminInventory(productId, data, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/inventory/admin/${encodeURIComponent(productId)}`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify(data),
    },
    "Failed to update inventory."
  );
}

export async function getInventoryMovements(productId, token) {
  return safeFetchWithAuth(
    `${API_BASE_URL}/api/inventory/admin/${encodeURIComponent(productId)}/movements`,
    { method: "GET", token },
    "Failed to load inventory history."
  );
}

export async function exportInventoryCsv(token) {
  const activeToken = token || getAccessToken();
  const res = await fetch(`${API_BASE_URL}/api/inventory/admin/export`, {
    method: "GET",
    credentials: "include",
    headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
  });
  if (!res.ok) {
    throw new Error("Failed to export inventory CSV.");
  }
  return res.text();
}

// ---------------------------------------------------------------------------
// ADMIN DASHBOARD, ANALYTICS, CRUD, ORDERS, PAYMENTS, CUSTOMERS, HOMEPAGE, LOGS
// ---------------------------------------------------------------------------
function toQs(params = {}) {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") query.append(k, String(v));
  }
  const s = query.toString();
  return s ? `?${s}` : "";
}

export async function getAdminDashboard(token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/dashboard`, { method: "GET", token }, "Failed to load dashboard.");
}

export async function getAdminAnalytics(range = "30d", token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/analytics${toQs({ range })}`, { method: "GET", token }, "Failed to load analytics.");
}

export async function getAdminProductsList(params = {}, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/products${toQs(params)}`, { method: "GET", token }, "Failed to load products.");
}

export async function createAdminProductFull(data, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/products`, { method: "POST", token, body: JSON.stringify(data) }, "Failed to create product.");
}

export async function updateAdminProduct(id, data, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/products/${encodeURIComponent(id)}`, { method: "PATCH", token, body: JSON.stringify(data) }, "Failed to update product.");
}

export async function deleteAdminProduct(id, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/products/${encodeURIComponent(id)}`, { method: "DELETE", token }, "Failed to delete product.");
}

export async function getAdminCategories(token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/categories`, { method: "GET", token }, "Failed to load categories.");
}

export async function createAdminCategory(data, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/categories`, { method: "POST", token, body: JSON.stringify(data) }, "Failed to create category.");
}

export async function updateAdminCategory(id, data, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/categories/${encodeURIComponent(id)}`, { method: "PATCH", token, body: JSON.stringify(data) }, "Failed to update category.");
}

export async function deleteAdminCategory(id, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/categories/${encodeURIComponent(id)}`, { method: "DELETE", token }, "Failed to delete category.");
}

export async function getAdminOrders(params = {}, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/orders${toQs(params)}`, { method: "GET", token }, "Failed to load orders.");
}

export async function updateAdminOrderStatus(id, data, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/orders/${encodeURIComponent(id)}/status`, { method: "PATCH", token, body: JSON.stringify(data) }, "Failed to update order status.");
}

export async function updateAdminOrderTracking(id, data, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/orders/${encodeURIComponent(id)}/tracking`, { method: "PATCH", token, body: JSON.stringify(data) }, "Failed to update tracking.");
}

export async function getAdminPayments(params = {}, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/payments${toQs(params)}`, { method: "GET", token }, "Failed to load payments.");
}

export async function refundAdminPayment(paymentId, reason, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/payments/${encodeURIComponent(paymentId)}/refund`, { method: "POST", token, body: JSON.stringify({ reason }) }, "Failed to process refund.");
}

export async function getAdminWebhooks(token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/webhooks`, { method: "GET", token }, "Failed to load webhook events.");
}

export async function getAdminCustomers(params = {}, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/customers${toQs(params)}`, { method: "GET", token }, "Failed to load customers.");
}

export async function getAdminCustomerDetail(id, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/customers/${encodeURIComponent(id)}`, { method: "GET", token }, "Failed to load customer details.");
}

export async function updateAdminCustomerStatus(id, data, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/customers/${encodeURIComponent(id)}/status`, { method: "PATCH", token, body: JSON.stringify(data) }, "Failed to update customer status.");
}

export async function getPublicHomepageSections() {
  return safeFetchWithAuth(`${API_BASE_URL}/api/homepage`, { method: "GET" }, "Failed to load homepage content.");
}

export async function getAdminHomepageSections(token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/homepage`, { method: "GET", token }, "Failed to load homepage sections.");
}

export async function createAdminHomepageSection(data, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/homepage`, { method: "POST", token, body: JSON.stringify(data) }, "Failed to create homepage section.");
}

export async function updateAdminHomepageSection(id, data, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/homepage/${encodeURIComponent(id)}`, { method: "PATCH", token, body: JSON.stringify(data) }, "Failed to update homepage section.");
}

export async function deleteAdminHomepageSection(id, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/homepage/${encodeURIComponent(id)}`, { method: "DELETE", token }, "Failed to delete homepage section.");
}

export async function getAdminActivityLogs(params = {}, token) {
  return safeFetchWithAuth(`${API_BASE_URL}/api/admin/logs${toQs(params)}`, { method: "GET", token }, "Failed to load activity logs.");
}
