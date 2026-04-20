/**
 * CampusBooking.test.js — Hardhat/Chai test suite
 *
 * Simulates:
 *   - 1 admin
 *   - 2 registered users
 *   - 1 unregistered user
 *
 * Run with: npx hardhat test
 */

const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("CampusBooking", function () {
  // ── Shared variables ─────────────────────────────────────────────────────
  let campusBooking;
  let admin, user1, user2, stranger;

  // Asset hourly rate: 0.001 ETH
  const HOURLY_RATE = ethers.parseEther("0.001");

  // Helper: compute booking cost
  const bookingCost = (hours) => HOURLY_RATE * BigInt(hours);

  // Helper: timestamp for "now + offset seconds"
  const future = async (offsetSeconds) => {
    const latest = await time.latest();
    return BigInt(latest) + BigInt(offsetSeconds);
  };

  // ── Deploy fresh contract before each test ────────────────────────────────
  beforeEach(async function () {
    [admin, user1, user2, stranger] = await ethers.getSigners();

    const CampusBooking = await ethers.getContractFactory("CampusBooking");
    campusBooking = await CampusBooking.deploy();
    await campusBooking.waitForDeployment();

    // Register two users
    await campusBooking.registerUser(user1.address);
    await campusBooking.registerUser(user2.address);

    // Add one asset
    await campusBooking.addAsset("Physics Lab A", "Lab with 20 stations", HOURLY_RATE);
  });

  // ─────────────────────────────────────────────────────────────────────────
  //  DEPLOYMENT & SETUP
  // ─────────────────────────────────────────────────────────────────────────
  describe("Deployment", function () {
    it("Should set the deployer as admin", async function () {
      expect(await campusBooking.admin()).to.equal(admin.address);
    });

    it("Should register admin as a user automatically", async function () {
      expect(await campusBooking.isRegistered(admin.address)).to.be.true;
    });

    it("Should correctly register user1 and user2", async function () {
      expect(await campusBooking.isRegistered(user1.address)).to.be.true;
      expect(await campusBooking.isRegistered(user2.address)).to.be.true;
    });

    it("Should NOT register stranger", async function () {
      expect(await campusBooking.isRegistered(stranger.address)).to.be.false;
    });

    it("Should create asset with ID 1", async function () {
      const asset = await campusBooking.getAsset(1);
      expect(asset.id).to.equal(1);
      expect(asset.name).to.equal("Physics Lab A");
      expect(asset.hourlyRate).to.equal(HOURLY_RATE);
      expect(asset.exists).to.be.true;
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  //  ADMIN FUNCTIONS
  // ─────────────────────────────────────────────────────────────────────────
  describe("Admin Functions", function () {
    it("Should allow admin to register a new user", async function () {
      await expect(campusBooking.registerUser(stranger.address))
        .to.emit(campusBooking, "UserRegistered")
        .withArgs(stranger.address);
      expect(await campusBooking.isRegistered(stranger.address)).to.be.true;
    });

    it("Should REJECT non-admin trying to register a user", async function () {
      await expect(
        campusBooking.connect(user1).registerUser(stranger.address)
      ).to.be.revertedWith("CampusBooking: Caller is not admin");
    });

    it("Should REJECT registering an already-registered user", async function () {
      await expect(
        campusBooking.registerUser(user1.address)
      ).to.be.revertedWith("CampusBooking: User already registered");
    });

    it("Should allow admin to add an asset", async function () {
      await expect(
        campusBooking.addAsset("Conference Hall", "Big hall", ethers.parseEther("0.002"))
      )
        .to.emit(campusBooking, "AssetAdded")
        .withArgs(2, "Conference Hall", ethers.parseEther("0.002"));

      expect(await campusBooking.assetCount()).to.equal(2);
    });

    it("Should REJECT non-admin adding an asset", async function () {
      await expect(
        campusBooking.connect(user1).addAsset("Fake Lab", "...", HOURLY_RATE)
      ).to.be.revertedWith("CampusBooking: Caller is not admin");
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  //  SUCCESSFUL BOOKING
  // ─────────────────────────────────────────────────────────────────────────
  describe("Successful Booking", function () {
    it("Should allow a registered user to book an asset", async function () {
      const start = await future(3600);       // 1 hour from now
      const end   = start + BigInt(7200);     // 2 hours duration

      const cost = bookingCost(2);

      await expect(
        campusBooking.connect(user1).bookAsset(1, start, end, { value: cost })
      )
        .to.emit(campusBooking, "BookingCreated")
        .withArgs(1, 1, user1.address, start, end, cost);

      const booking = await campusBooking.getBooking(1);
      expect(booking.user).to.equal(user1.address);
      expect(booking.assetId).to.equal(1);
      expect(booking.amountPaid).to.equal(cost);
      expect(booking.cancelled).to.be.false;
    });

    it("Should store booking in user's booking list", async function () {
      const start = await future(3600);
      const end   = start + BigInt(3600);
      await campusBooking.connect(user1).bookAsset(1, start, end, { value: bookingCost(1) });

      const userBookings = await campusBooking.getUserBookings(user1.address);
      expect(userBookings.length).to.equal(1);
      expect(userBookings[0]).to.equal(1);
    });

    it("Should store booking in asset's booking list", async function () {
      const start = await future(3600);
      const end   = start + BigInt(3600);
      await campusBooking.connect(user1).bookAsset(1, start, end, { value: bookingCost(1) });

      const assetBookings = await campusBooking.getAssetBookings(1);
      expect(assetBookings.length).to.equal(1);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  //  REJECTED BOOKINGS
  // ─────────────────────────────────────────────────────────────────────────
  describe("Booking Rejections", function () {
    it("Should REJECT booking from unregistered user (stranger)", async function () {
      const start = await future(3600);
      const end   = start + BigInt(3600);

      await expect(
        campusBooking.connect(stranger).bookAsset(1, start, end, { value: bookingCost(1) })
      ).to.be.revertedWith("CampusBooking: User not registered");
    });

    it("Should REJECT booking for a non-existent asset", async function () {
      const start = await future(3600);
      const end   = start + BigInt(3600);

      await expect(
        campusBooking.connect(user1).bookAsset(99, start, end, { value: bookingCost(1) })
      ).to.be.revertedWith("CampusBooking: Asset does not exist");
    });

    it("Should REJECT booking with wrong ETH amount", async function () {
      const start = await future(3600);
      const end   = start + BigInt(3600); // 1 hour

      await expect(
        campusBooking.connect(user1).bookAsset(1, start, end, { value: bookingCost(2) }) // sent 2 hrs worth
      ).to.be.revertedWith("CampusBooking: Incorrect ETH amount sent");
    });

    it("Should REJECT booking with startTime in the past", async function () {
      const past = BigInt(await time.latest()) - BigInt(3600);
      const end  = BigInt(await time.latest()) + BigInt(3600);

      await expect(
        campusBooking.connect(user1).bookAsset(1, past, end, { value: bookingCost(2) })
      ).to.be.revertedWith("CampusBooking: Start time must be in the future");
    });

    it("Should REJECT booking with non-whole-hour duration", async function () {
      const start = await future(3600);
      const end   = start + BigInt(4500); // 1.25 hours (not a whole number)

      await expect(
        campusBooking.connect(user1).bookAsset(1, start, end, { value: HOURLY_RATE })
      ).to.be.revertedWith("CampusBooking: Duration must be in whole hours");
    });

    // ── Overlap Tests ────────────────────────────────────────────────────────
    it("Should REJECT a booking that fully overlaps an existing one", async function () {
      const start = await future(3600);
      const end   = start + BigInt(7200); // 2 hrs

      // First booking: hours 1–3
      await campusBooking.connect(user1).bookAsset(1, start, end, { value: bookingCost(2) });

      // Second booking: hours 1–3 (exact overlap)
      await expect(
        campusBooking.connect(user2).bookAsset(1, start, end, { value: bookingCost(2) })
      ).to.be.revertedWith("CampusBooking: Time slot overlaps with an existing booking");
    });

    it("Should REJECT a partial overlap (new slot starts during existing)", async function () {
      const start = await future(3600);
      const end   = start + BigInt(7200); // hours 1–3

      await campusBooking.connect(user1).bookAsset(1, start, end, { value: bookingCost(2) });

      // Overlapping: starts at hour 2, ends at hour 4
      const overlapStart = start + BigInt(3600);
      const overlapEnd   = overlapStart + BigInt(7200);

      await expect(
        campusBooking.connect(user2).bookAsset(1, overlapStart, overlapEnd, { value: bookingCost(2) })
      ).to.be.revertedWith("CampusBooking: Time slot overlaps with an existing booking");
    });

    it("Should ALLOW non-overlapping consecutive bookings", async function () {
      const start1 = await future(3600);
      const end1   = start1 + BigInt(3600); // hour 1–2
      const start2 = end1;                   // hour 2–3
      const end2   = start2 + BigInt(3600);

      await campusBooking.connect(user1).bookAsset(1, start1, end1, { value: bookingCost(1) });

      // Should NOT revert
      await expect(
        campusBooking.connect(user2).bookAsset(1, start2, end2, { value: bookingCost(1) })
      ).to.emit(campusBooking, "BookingCreated");
    });

    it("Should ALLOW booking a cancelled slot again", async function () {
      const start = await future(48 * 3600); // 48 hrs away
      const end   = start + BigInt(3600);

      // Book it
      await campusBooking.connect(user1).bookAsset(1, start, end, { value: bookingCost(1) });

      // Admin cancels
      await campusBooking.cancelBooking(1);

      // user2 books the same slot — should succeed
      await expect(
        campusBooking.connect(user2).bookAsset(1, start, end, { value: bookingCost(1) })
      ).to.emit(campusBooking, "BookingCreated");
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  //  CANCELLATIONS
  // ─────────────────────────────────────────────────────────────────────────
  describe("Cancellations", function () {
    let start, end;

    beforeEach(async function () {
      // Book a slot 48 hours in the future
      start = await future(48 * 3600);
      end   = start + BigInt(3600);
      await campusBooking.connect(user1).bookAsset(1, start, end, { value: bookingCost(1) });
    });

    // ── Admin cancellation ───────────────────────────────────────────────────
    it("Admin cancel: should mark booking as cancelled", async function () {
      await campusBooking.cancelBooking(1);
      const booking = await campusBooking.getBooking(1);
      expect(booking.cancelled).to.be.true;
    });

    it("Admin cancel: should issue 100% refund", async function () {
      const balanceBefore = await ethers.provider.getBalance(user1.address);
      await campusBooking.cancelBooking(1); // admin cancels
      const balanceAfter = await ethers.provider.getBalance(user1.address);

      // user1 should receive the full amount back
      expect(balanceAfter - balanceBefore).to.equal(bookingCost(1));
    });

    it("Admin cancel: should emit BookingCancelled and RefundIssued events", async function () {
      await expect(campusBooking.cancelBooking(1))
        .to.emit(campusBooking, "BookingCancelled").withArgs(1, admin.address)
        .and.to.emit(campusBooking, "RefundIssued").withArgs(user1.address, bookingCost(1));
    });

    // ── User cancellation — >24h before start (100% refund) ─────────────────
    it("User cancel (>24h before): should give 100% refund", async function () {
      const balanceBefore = await ethers.provider.getBalance(user1.address);
      const tx = await campusBooking.connect(user1).cancelBooking(1);
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * tx.gasPrice;
      const balanceAfter = await ethers.provider.getBalance(user1.address);

      // net change should equal full refund minus gas
      expect(balanceAfter - balanceBefore + gasUsed).to.equal(bookingCost(1));
    });

    // ── User cancellation — <24h before start (50% refund) ──────────────────
    it("User cancel (<24h before): should give 50% refund", async function () {
      // Warp time so we're within 24 hours of the booking start
      const almostStart = Number(start) - 3600; // 1 hour before start
      await time.increaseTo(almostStart);

      const balanceBefore = await ethers.provider.getBalance(user1.address);
      const tx = await campusBooking.connect(user1).cancelBooking(1);
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * tx.gasPrice;
      const balanceAfter = await ethers.provider.getBalance(user1.address);

      const expectedRefund = bookingCost(1) / BigInt(2);
      expect(balanceAfter - balanceBefore + gasUsed).to.equal(expectedRefund);
    });

    // ── Double-cancel protection ─────────────────────────────────────────────
    it("Should REJECT cancelling an already-cancelled booking", async function () {
      await campusBooking.cancelBooking(1); // first cancel
      await expect(campusBooking.cancelBooking(1)).to.be.revertedWith(
        "CampusBooking: Booking already cancelled"
      );
    });

    // ── Unauthorized cancellation ────────────────────────────────────────────
    it("Should REJECT stranger trying to cancel user1's booking", async function () {
      await expect(
        campusBooking.connect(stranger).cancelBooking(1)
      ).to.be.revertedWith("CampusBooking: Not authorized to cancel this booking");
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  //  VIEW FUNCTIONS
  // ─────────────────────────────────────────────────────────────────────────
  describe("View Functions", function () {
    it("getAllAssets should return all added assets", async function () {
      await campusBooking.addAsset("Hall B", "Big hall", ethers.parseEther("0.002"));
      const assets = await campusBooking.getAllAssets();
      expect(assets.length).to.equal(2);
      expect(assets[0].name).to.equal("Physics Lab A");
      expect(assets[1].name).to.equal("Hall B");
    });
  });
});
