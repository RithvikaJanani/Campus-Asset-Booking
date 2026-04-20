/**
 * ConnectWallet.js — Landing page prompting wallet connection
 */

import React from "react";

export default function ConnectWallet({ onConnect, connecting, error }) {
  return (
    <div className="connect-page">
      <div className="connect-card">
        <div className="connect-icon">🏛️</div>
        <h1 className="connect-title">CampusBook</h1>
        <p className="connect-subtitl
          ````````````````````````                ``~~e">Decentralized Campus Asset Booking System</p>
        <p className="connect-description">
          Book labs, conference halls, and equipment securely on-chain.
          All bookings are recorded on the Ethereum blockchain — transparent, tamper-proof.
        </p>

        <div className="connect-features">
          <div className="feature-item">🔒 Admin-approved access only</div>
          <div className="feature-item">⛓️ On-chain booking history</div>
          <div className="feature-item">💸 Automatic ETH refunds</div>
          <div className="feature-item">🚫 Conflict detection built-in</div>
        </div>

        {error && <div className="error-box">{error}</div>}

        <button
          className="btn btn-primary btn-large"
          onClick={onConnect}
          disabled={connecting}
        >
          {connecting ? "Connecting…" : "🦊 Connect MetaMask"}
        </button>

        <p className="connect-note">
          Make sure MetaMask is installed and connected to <strong>Localhost 8545</strong>
        </p>
      </div>
    </div>
  );
}
