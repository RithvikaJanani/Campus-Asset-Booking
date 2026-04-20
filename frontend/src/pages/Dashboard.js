/**
 * Dashboard.js — Shows the current user's bookings with cancel option
 */

import React, { useEffect, useState, useCallback } from "react";
import { ethers } from "ethers";
import { fetchUserBookings, fetchAllAssets, cancelBooking } from "../utils/contract";
import { formatTimestamp } from "../utils/contract";
import toast from "react-hot-toast";

export default function Dashboard({ account, isAdmin }) {
  const [bookings, setBookings] = useState([]);
  const [assets, setAssets] = useState({});
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(null); // bookingId being cancelled

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [rawBookings, rawAssets] = await Promise.all([
        fetchUserBookings(account),
        fetchAllAssets(),
      ]);
      // Build a quick lookup map: assetId → asset
      const assetMap = {};
      rawAssets.forEach((a) => (assetMap[a.id] = a));
      setAssets(assetMap);
      setBookings(rawBookings);
    } catch (err) {
      toast.error("Failed to load bookings.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [account]);

  useEffect(() => { load(); }, [load]);

  // ── Handle cancel ──────────────────────────────────────────────────────
  const handleCancel = async (bookingId, startTime) => {
    const now = Math.floor(Date.now() / 1000);
    const hoursUntil = (startTime - now) / 3600;
    const refundPct = isAdmin || hoursUntil > 24 ? "100%" : "50%";

    const confirmed = window.confirm(
      `Cancel booking #${bookingId}?\n\nExpected refund: ${refundPct} of paid amount.`
    );
    if (!confirmed) return;

    try {
      setCancelling(bookingId);
      toast.loading("Cancelling booking…", { id: "cancel" });
      await cancelBooking(bookingId);
      toast.success("Booking cancelled. Refund issued!", { id: "cancel" });
      load(); // refresh
    } catch (err) {
      const msg = err?.reason || err?.message || "Cancellation failed";
      toast.error(msg, { id: "cancel" });
      console.error(err);
    } finally {
      setCancelling(null);
    }
  };

  if (loading) return <div className="page"><div className="loading-spinner">Loading bookings…</div></div>;

  const now = Math.floor(Date.now() / 1000);

  const activeBookings = bookings.filter((b) => !b.cancelled && b.endTime > now);
  const pastBookings   = bookings.filter((b) => !b.cancelled && b.endTime <= now);
  const cancelled      = bookings.filter((b) => b.cancelled);

  return (
    <div className="page">
      <div className="page-header">
        <h2 className="page-title">📊 My Bookings</h2>
        <p className="page-subtitle">
          {account.slice(0, 6)}…{account.slice(-4)}
        </p>
        <button className="btn btn-secondary" onClick={load}>🔄 Refresh</button>
      </div>

      {bookings.length === 0 && (
        <div className="empty-state">
          <p>You have no bookings yet.</p>
        </div>
      )}

      {/* Active / Upcoming */}
      {activeBookings.length > 0 && (
        <section className="booking-section">
          <h3 className="section-title">🟢 Active & Upcoming</h3>
          <div className="booking-list">
            {activeBookings.map((b) => {
              const asset = assets[b.assetId];
              const hoursUntil = (b.startTime - now) / 3600;
              const refundPct  = isAdmin || hoursUntil > 24 ? "100%" : "50%";

              return (
                <div key={b.id} className="booking-card booking-active">
                  <div className="booking-header">
                    <span className="booking-id">Booking #{b.id}</span>
                    <span className="booking-asset">{asset?.name || `Asset #${b.assetId}`}</span>
                  </div>
                  <div className="booking-times">
                    <div>🕐 Start: <strong>{formatTimestamp(b.startTime)}</strong></div>
                    <div>🕔 End:   <strong>{formatTimestamp(b.endTime)}</strong></div>
                  </div>
                  <div className="booking-paid">
                    Paid: <strong>{b.amountPaidEth} ETH</strong>
                  </div>
                  <div className="booking-refund-note">
                    Cancel now → {refundPct} refund
                  </div>
                  <button
                    className="btn btn-danger btn-sm"
                    disabled={cancelling === b.id}
                    onClick={() => handleCancel(b.id, b.startTime)}
                  >
                    {cancelling === b.id ? "Cancelling…" : "Cancel Booking"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Past */}
      {pastBookings.length > 0 && (
        <section className="booking-section">
          <h3 className="section-title">⏳ Past Bookings</h3>
          <div className="booking-list">
            {pastBookings.map((b) => {
              const asset = assets[b.assetId];
              return (
                <div key={b.id} className="booking-card booking-past">
                  <div className="booking-header">
                    <span className="booking-id">Booking #{b.id}</span>
                    <span className="booking-asset">{asset?.name || `Asset #${b.assetId}`}</span>
                  </div>
                  <div className="booking-times">
                    <div>🕐 {formatTimestamp(b.startTime)}</div>
                    <div>🕔 {formatTimestamp(b.endTime)}</div>
                  </div>
                  <div className="booking-paid">Paid: {b.amountPaidEth} ETH</div>
                  <span className="status-badge status-completed">Completed</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Cancelled */}
      {cancelled.length > 0 && (
        <section className="booking-section">
          <h3 className="section-title">❌ Cancelled</h3>
          <div className="booking-list">
            {cancelled.map((b) => {
              const asset = assets[b.assetId];
              return (
                <div key={b.id} className="booking-card booking-cancelled">
                  <div className="booking-header">
                    <span className="booking-id">Booking #{b.id}</span>
                    <span className="booking-asset">{asset?.name || `Asset #${b.assetId}`}</span>
                  </div>
                  <div className="booking-times">
                    <div>{formatTimestamp(b.startTime)} → {formatTimestamp(b.endTime)}</div>
                  </div>
                  <span className="status-badge status-cancelled">Cancelled</span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
