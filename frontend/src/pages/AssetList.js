
/**
 * AssetList.js — Shows all registered campus assets
 */

import React, { useEffect, useState } from "react";
import { fetchAllAssets, getContract } from "../utils/contract";
import toast from "react-hot-toast";

// Emoji icons for assets (cycles through these)
const ASSET_ICONS = ["🔬", "🏟️", "🖥️", "📡", "🧪", "📽️", "🔧", "📚"];

export default function AssetList({ account, isRegistered, onBook }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);

  // 🔥 Register function
  const handleRegister = async () => {
    try {
      const contract = await getContract();
      const tx = await contract.registerUser(account);
      await tx.wait();

      toast.success("Registered successfully!");
      window.location.reload(); // refresh UI
    } catch (err) {
      console.error(err);
      toast.error("Registration failed (are you admin?)");
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchAllAssets();
        setAssets(data.filter((a) => a.exists));
      } catch (err) {
        toast.error("Failed to load assets. Is the local node running?");
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div className="page">
        <div className="loading-spinner">Loading assets…</div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2 className="page-title">📋 Available Assets</h2>
        <p className="page-subtitle">Select an asset to book a time slot</p>

        {!isRegistered && (
          <div className="warning-box">
            ⚠️ Your wallet is not registered. Ask the admin to register you before booking.

            <button
              style={{
                marginTop: "10px",
                padding: "8px 12px",
                borderRadius: "6px",
                background: "#4CAF50",
                color: "white",
                border: "none",
                cursor: "pointer"
              }}
              onClick={handleRegister}
            >
              Register Myself (Admin)
            </button>
          </div>
        )}
      </div>

      {assets.length === 0 ? (
        <div className="empty-state">
          <p>No assets available. Ask the admin to add some.</p>
        </div>
      ) : (
        <div className="asset-grid">
          {assets.map((asset, i) => (
            <div key={asset.id} className="asset-card">
              <div className="asset-icon">
                {ASSET_ICONS[i % ASSET_ICONS.length]}
              </div>

              <div className="asset-info">
                <h3 className="asset-name">{asset.name}</h3>
                <p className="asset-description">{asset.description}</p>

                <div className="asset-rate">
                  <span className="rate-label">Rate:</span>
                  <span className="rate-value">
                    {asset.hourlyRateEth} ETH / hr
                  </span>
                </div>
              </div>

              <button
                className="btn btn-primary"
                onClick={() => {
                  if (!isRegistered) {
                    toast.error(
                      "You must be registered by admin to book assets."
                    );
                    return;
                  }
                  onBook(asset);
                }}
              >
                Book Now
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

