/**
 * BookingForm.js — Form to book a specific asset
 *
 * Calculates cost dynamically, validates inputs, then sends the transaction.
 */

import React, { useState, useMemo } from "react";
import { ethers } from "ethers";
import { bookAsset, toUnixTimestamp, calcBookingCost } from "../utils/contract";
import toast from "react-hot-toast";

export default function BookingForm({ account, isRegistered, asset, onBack, onSuccess }) {
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [loading, setLoading] = useState(false);

  // ── Compute cost live as the user adjusts times ──────────────────────────
  const { cost, durationHours, error: timeError } = useMemo(() => {
    if (!startTime || !endTime || !asset) return { cost: null, durationHours: 0, error: null };

    const startTs = toUnixTimestamp(startTime);
    const endTs   = toUnixTimestamp(endTime);

    if (endTs <= startTs) return { cost: null, durationHours: 0, error: "End time must be after start time" };
    if (startTs < Math.floor(Date.now() / 1000)) return { cost: null, durationHours: 0, error: "Start time must be in the future" };

    const diffSec = endTs - startTs;
    if (diffSec % 3600 !== 0) return { cost: null, durationHours: 0, error: "Duration must be in whole hours (e.g. 1hr, 2hr)" };

    const hours = diffSec / 3600;
    const total = calcBookingCost(asset.hourlyRate, startTs, endTs);
    return { cost: total, durationHours: hours, error: null };
  }, [startTime, endTime, asset]);

  // ── Submit booking ────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isRegistered) { toast.error("You are not a registered user."); return; }
    if (timeError) { toast.error(timeError); return; }
    if (!cost) { toast.error("Please select valid start and end times."); return; }

    const startTs = toUnixTimestamp(startTime);
    const endTs   = toUnixTimestamp(endTime);

    try {
      setLoading(true);
      toast.loading("Sending transaction…", { id: "book" });
      await bookAsset(asset.id, startTs, endTs, cost);
      toast.success(`Booking confirmed! Paid ${ethers.formatEther(cost)} ETH`, { id: "book" });
      onSuccess();
    } catch (err) {
      const msg = err?.reason || err?.message || "Transaction failed";
      toast.error(msg, { id: "book" });
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!asset) {
    return (
      <div className="page">
        <p>No asset selected. <button className="link-btn" onClick={onBack}>Go back</button></p>
      </div>
    );
  }

  // Min datetime = now (rounded up to next hour for UX)
  const minDatetime = new Date(Math.ceil(Date.now() / 3600000) * 3600000)
    .toISOString()
    .slice(0, 16);

  return (
    <div className="page">
      <div className="page-header">
        <button className="back-btn" onClick={onBack}>← Back to Assets</button>
        <h2 className="page-title">📅 Book Asset</h2>
      </div>

      <div className="form-card">
        {/* Asset summary */}
        <div className="selected-asset-banner">
          <div className="selected-asset-name">🏷️ {asset.name}</div>
          <div className="selected-asset-desc">{asset.description}</div>
          <div className="selected-asset-rate">Rate: {asset.hourlyRateEth} ETH / hour</div>
        </div>

        {!isRegistered && (
          <div className="error-box">
            ⛔ Your wallet is not registered. Contact admin to get access.
          </div>
        )}

        <form onSubmit={handleSubmit} className="booking-form">
          <div className="form-group">
            <label htmlFor="startTime">Start Time</label>
            <input
              id="startTime"
              type="datetime-local"
              value={startTime}
              min={minDatetime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="endTime">End Time</label>
            <input
              id="endTime"
              type="datetime-local"
              value={endTime}
              min={startTime || minDatetime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
          </div>

          {/* Live cost preview */}
          {(cost || timeError) && (
            <div className={`cost-preview ${timeError ? "cost-error" : ""}`}>
              {timeError ? (
                <span>⚠️ {timeError}</span>
              ) : (
                <>
                  <div className="cost-row">
                    <span>Duration:</span>
                    <strong>{durationHours} hour{durationHours !== 1 ? "s" : ""}</strong>
                  </div>
                  <div className="cost-row">
                    <span>Total Cost:</span>
                    <strong className="cost-amount">{ethers.formatEther(cost)} ETH</strong>
                  </div>
                </>
              )}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-large"
            disabled={loading || !isRegistered || !!timeError || !cost}
          >
            {loading ? "Processing…" : `Confirm Booking (${cost ? ethers.formatEther(cost) : "0"} ETH)`}
          </button>
        </form>
      </div>
    </div>
  );
}
