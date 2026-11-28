import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Clock, RefreshCw, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import * as shopApi from "../api/shopApi";

export default function PaymentPendingPage() {
  const { orderId } = useParams();
  const { token, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const checkStatus = async () => {
    if (!orderId || !token) return;
    setRefreshing(true);
    try {
      const res = await shopApi.getPaymentStatus(orderId, token);
      const data = res?.data;
      setStatusData(data);
      if (data?.status === "SUCCESS") {
        navigate(`/order-success/${orderId}`, { replace: true });
      } else if (data?.status === "FAILED") {
        navigate(`/payment-failed/${orderId}`, { replace: true });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate("/login");
      return;
    }
    if (orderId && token) {
      checkStatus();
    }
  }, [orderId, token, authLoading, isAuthenticated]);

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
        <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto">
          <Clock size={36} />
        </div>
        <h1 className="font-display text-3xl text-stone-900">Payment Verification Pending</h1>
        {statusData && (
          <p className="text-xs font-mono text-stone-500">
            Order #{statusData.orderNumber} · Amount: ₹{Number(statusData.amount).toFixed(2)}
          </p>
        )}
        <p className="text-sm text-stone-600">
          We are waiting for final payment confirmation from Razorpay. Please do not submit a
          duplicate payment.
        </p>

        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-4">
          <button
            type="button"
            disabled={refreshing}
            onClick={checkStatus}
            className="inline-flex items-center justify-center gap-2 bg-stone-900 text-white px-6 py-3 text-xs font-semibold hover:bg-amber-700 disabled:opacity-50"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Checking..." : "Refresh Payment Status"}
          </button>
          <Link
            to="/orders"
            className="inline-flex items-center justify-center border border-stone-300 text-stone-800 px-6 py-3 text-xs font-semibold hover:bg-stone-50"
          >
            View My Orders
          </Link>
        </div>
      </div>
    </div>
  );
}
