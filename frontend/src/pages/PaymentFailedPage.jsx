import { useState, useEffect } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { XCircle, RotateCcw, ShoppingBag, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import * as shopApi from "../api/shopApi";

export default function PaymentFailedPage() {
  const { orderId } = useParams();
  const { token, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState(location.state?.reason || "");

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate("/login");
      return;
    }
    if (orderId && token) {
      shopApi
        .getOrderById(orderId, token)
        .then((res) => {
          const loaded = res?.data;
          if (loaded?.payment?.status === "SUCCESS") {
            navigate(`/order-success/${orderId}`, { replace: true });
            return;
          }
          setOrder(loaded);
        })
        .catch((err) => setError(err.message || "Unable to load order."))
        .finally(() => setLoading(false));
    }
  }, [orderId, token, authLoading, isAuthenticated, navigate]);

  const handleRetry = async () => {
    if (!order || retrying) return;
    setRetrying(true);
    setError("");
    try {
      const paymentRes = await shopApi.createPayment(order.id, token);
      const session = paymentRes?.data;
      if (session?.provider === "razorpay" && typeof window.Razorpay === "function") {
        const rzp = new window.Razorpay({
          key: session.keyId,
          amount: session.amountPaise,
          currency: session.currency || "INR",
          name: "ShopWave",
          description: `Order #${order.orderNumber}`,
          order_id: session.providerOrderId,
          handler: async (resp) => {
            const verifyRes = await shopApi.verifyPayment(
              {
                orderId: order.id,
                providerOrderId: resp.razorpay_order_id,
                providerPaymentId: resp.razorpay_payment_id,
                signature: resp.razorpay_signature,
                provider: "razorpay",
              },
              token
            );
            if (verifyRes?.success) {
              navigate(`/order-success/${order.id}`);
            } else {
              navigate(`/payment-pending/${order.id}`);
            }
          },
        });
        rzp.open();
      } else {
        navigate(`/orders/${order.id}`);
      }
    } catch (err) {
      setError(err.message || "Unable to retry payment. Please start a new checkout.");
    } finally {
      setRetrying(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <Loader2 className="animate-spin text-stone-400 mx-auto" size={32} />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-6">
      <div className="bg-white border border-stone-200 p-8 rounded-xs space-y-4">
        <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto">
          <XCircle size={36} />
        </div>
        <h1 className="font-display text-3xl text-stone-900">Payment Unsuccessful</h1>
        {order && (
          <p className="text-xs font-mono text-stone-500">
            Order #{order.orderNumber} · Amount: ₹{Number(order.totalAmount).toFixed(2)}
          </p>
        )}
        <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 p-3 rounded-xs">
          {error || "Your payment could not be completed. No funds were captured."}
        </p>

        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-4">
          {order?.status === "PENDING" && (
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetry}
              className="inline-flex items-center justify-center gap-2 bg-stone-900 text-white px-6 py-3 text-xs font-semibold hover:bg-amber-700 disabled:opacity-50"
            >
              <RotateCcw size={14} />
              {retrying ? "Initializing..." : "Retry Payment"}
            </button>
          )}
          <Link
            to="/cart"
            className="inline-flex items-center justify-center gap-2 border border-stone-300 text-stone-800 px-6 py-3 text-xs font-semibold hover:bg-stone-50"
          >
            <ShoppingBag size={14} /> Return to Bag
          </Link>
        </div>
      </div>
    </div>
  );
}
