/**
 * AdminPanel.js — Admin-only controls
 * - Register new users
 * - Add new assets
 */

import React, { useState } from "react";
import { registerUser, addAsset } from "../utils/contract";
import { ethers } from "ethers";
import toast from "react-hot-toast";

export default function AdminPanel({ account }) {
  // ── User registration state ──────────────────────────────────────────────
  const [userAddr, setUserAddr] = useState("");
  const [registerLoading, setRegisterLoading] = useState(false);

  // ── Add asset state ──────────────────────────────────────────────────────
  const [assetName, setAssetName] = useState("");
  const [assetDesc, setAssetDesc] = useState("");
  const [assetRate, setAssetRate] = useState(""); // ETH string
  const [assetLoading, setAssetLoading] = useState(false);

  // ── Register user handler ────────────────────────────────────────────────
  const handleRegisterUser = async (e) => {
    e.preventDefault();
    if (!ethers.isAddress(userAddr)) {
      toast.error("Invalid Ethereum address.");
      return;
    }
    try {
      setRegisterLoading(true);
      toast.loading("Registering user…", { id: "reg" });
      await registerUser(userAddr);
      toast.success(`User ${userAddr.slice(0, 8)}… registered!`, { id: "reg" });
      setUserAddr("");
    } catch (err) {
      const msg = err?.reason || err?.message || "Failed to register user";
      toast.error(msg, { id: "reg" });
    } finally {
      setRegisterLoading(false);
    }
  };

  // ── Add asset handler ────────────────────────────────────────────────────
  const handleAddAsset = async (e) => {
    e.preventDefault();
    if (!assetName.trim()) { toast.error("Asset name is required."); return; }
    if (!assetRate || parseFloat(assetRate) <= 0) { toast.error("Hourly rate must be > 0 ETH."); return; }

    try {
      setAssetLoading(true);
      toast.loading("Adding asset…", { id: "asset" });
      await addAsset(assetName.trim(), assetDesc.trim(), assetRate);
      toast.success(`Asset "${assetName}" added!`, { id: "asset" });
      setAssetName("");
      setAssetDesc("");
      setAssetRate("");
    } catch (err) {
      const msg = err?.reason || err?.message || "Failed to add asset";
      toast.error(msg, { id: "asset" });
    } finally {
      setAssetLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h2 className="page-title">⚙️ Admin Panel</h2>
        <p className="page-subtitle">Logged in as admin: {account.slice(0, 10)}…</p>
      </div>

      <div className="admin-grid">
        {/* ── Register User ─────────────────────────────────────────────── */}
        <div className="form-card">
          <h3 className="form-card-title">👤 Register User</h3>
          <p className="form-card-desc">
            Grant a wallet address permission to book assets.
          </p>
          <form onSubmit={handleRegisterUser}>
            <div className="form-group">
              <label htmlFor="userAddr">Wallet Address</label>
              <input
                id="userAddr"
                type="text"
                placeholder="0x1234…abcd"
                value={userAddr}
                onChange={(e) => setUserAddr(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={registerLoading}
            >
              {registerLoading ? "Registering…" : "Register User"}
            </button>
          </form>
        </div>

        {/* ── Add Asset ─────────────────────────────────────────────────── */}
        <div className="form-card">
          <h3 className="form-card-title">🏛️ Add Asset</h3>
          <p className="form-card-desc">
            Add a new bookable campus resource.
          </p>
          <form onSubmit={handleAddAsset}>
            <div className="form-group">
              <label htmlFor="assetName">Asset Name</label>
              <input
                id="assetName"
                type="text"
                placeholder="e.g. Chemistry Lab A"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="assetDesc">Description</label>
              <textarea
                id="assetDesc"
                rows={3}
                placeholder="Brief description of the asset…"
                value={assetDesc}
                onChange={(e) => setAssetDesc(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="assetRate">Hourly Rate (ETH)</label>
              <input
                id="assetRate"
                type="number"
                step="0.0001"
                min="0.0001"
                placeholder="e.g. 0.001"
                value={assetRate}
                onChange={(e) => setAssetRate(e.target.value)}
                required
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={assetLoading}
            >
              {assetLoading ? "Adding…" : "Add Asset"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
