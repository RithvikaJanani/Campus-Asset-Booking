// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title CampusBooking
 * @dev Decentralized Campus Asset Booking System
 * @notice Admin-controlled booking system for campus resources (labs, halls, equipment)
 */
contract CampusBooking {
    // ─────────────────────────────────────────────
    //  STATE VARIABLES
    // ─────────────────────────────────────────────

    address public admin;          // The deployer becomes admin
    uint256 public assetCount;     // Auto-incrementing asset ID counter
    uint256 public bookingCount;   // Auto-incrementing booking ID counter

    // ─────────────────────────────────────────────
    //  STRUCTS
    // ─────────────────────────────────────────────

    /**
     * @dev Represents a bookable campus asset (lab, hall, equipment, etc.)
     */
    struct Asset {
        uint256 id;
        string name;
        string description;
        uint256 hourlyRate;   // Cost in wei per hour
        bool exists;          // Soft-delete flag
    }

    /**
     * @dev Represents a single booking made by a user
     */
    struct Booking {
        uint256 id;
        uint256 assetId;
        address user;
        uint256 startTime;    // Unix timestamp
        uint256 endTime;      // Unix timestamp
        uint256 amountPaid;   // ETH paid in wei
        bool cancelled;
    }

    // ─────────────────────────────────────────────
    //  MAPPINGS
    // ─────────────────────────────────────────────

    mapping(uint256 => Asset) public assets;                          // assetId => Asset
    mapping(uint256 => Booking) public bookings;                      // bookingId => Booking
    mapping(address => bool) public registeredUsers;                  // user => isRegistered
    mapping(uint256 => uint256[]) public assetBookings;               // assetId => list of bookingIds
    mapping(address => uint256[]) public userBookings;                // user => list of bookingIds

    // ─────────────────────────────────────────────
    //  EVENTS
    // ─────────────────────────────────────────────

    event UserRegistered(address indexed user);
    event AssetAdded(uint256 indexed assetId, string name, uint256 hourlyRate);
    event BookingCreated(
        uint256 indexed bookingId,
        uint256 indexed assetId,
        address indexed user,
        uint256 startTime,
        uint256 endTime,
        uint256 amountPaid
    );
    event BookingCancelled(uint256 indexed bookingId, address indexed cancelledBy);
    event RefundIssued(address indexed to, uint256 amount);

    // ─────────────────────────────────────────────
    //  MODIFIERS
    // ─────────────────────────────────────────────

    /// @dev Restricts function to admin only
    modifier onlyAdmin() {
        require(msg.sender == admin, "CampusBooking: Caller is not admin");
        _;
    }

    /// @dev Restricts function to registered users only
    modifier onlyRegistered() {
        require(registeredUsers[msg.sender], "CampusBooking: User not registered");
        _;
    }

    // ─────────────────────────────────────────────
    //  CONSTRUCTOR
    // ─────────────────────────────────────────────

    constructor() {
        admin = msg.sender;
        // Admin is automatically a registered user
        registeredUsers[msg.sender] = true;
    }

    // ─────────────────────────────────────────────
    //  ADMIN FUNCTIONS
    // ─────────────────────────────────────────────

    /**
     * @notice Admin registers a wallet address as an approved user
     * @param _user Wallet address to register
     */
    function registerUser(address _user) external onlyAdmin {
        require(_user != address(0), "CampusBooking: Invalid address");
        require(!registeredUsers[_user], "CampusBooking: User already registered");
        registeredUsers[_user] = true;
        emit UserRegistered(_user);
    }

    /**
     * @notice Admin adds a new bookable asset to the system
     * @param _name Asset name (e.g., "Chemistry Lab A")
     * @param _description Short description of the asset
     * @param _hourlyRate Cost in wei per hour
     */
    function addAsset(
        string calldata _name,
        string calldata _description,
        uint256 _hourlyRate
    ) external onlyAdmin {
        require(bytes(_name).length > 0, "CampusBooking: Name cannot be empty");
        require(_hourlyRate > 0, "CampusBooking: Hourly rate must be > 0");

        assetCount++;
        assets[assetCount] = Asset({
            id: assetCount,
            name: _name,
            description: _description,
            hourlyRate: _hourlyRate,
            exists: true
        });

        emit AssetAdded(assetCount, _name, _hourlyRate);
    }

    // ─────────────────────────────────────────────
    //  BOOKING FUNCTION
    // ─────────────────────────────────────────────

    /**
     * @notice Book an asset for a specific time range
     * @dev User must send exact ETH = hourlyRate × duration in hours
     * @param _assetId ID of the asset to book
     * @param _startTime Unix timestamp for booking start
     * @param _endTime Unix timestamp for booking end
     */
    function bookAsset(
        uint256 _assetId,
        uint256 _startTime,
        uint256 _endTime
    ) external payable onlyRegistered {
        // ── Validation ──────────────────────────────
        require(assets[_assetId].exists, "CampusBooking: Asset does not exist");
        require(_startTime >= block.timestamp, "CampusBooking: Start time must be in the future");
        require(_endTime > _startTime, "CampusBooking: End time must be after start time");

        // Calculate duration in hours (must be whole hours)
        uint256 durationSeconds = _endTime - _startTime;
        require(durationSeconds % 3600 == 0, "CampusBooking: Duration must be in whole hours");

        uint256 durationHours = durationSeconds / 3600;
        uint256 requiredAmount = assets[_assetId].hourlyRate * durationHours;

        require(msg.value == requiredAmount, "CampusBooking: Incorrect ETH amount sent");

        // ── Overlap Detection ────────────────────────
        // Check all existing bookings for this asset
        uint256[] storage existingBookingIds = assetBookings[_assetId];
        for (uint256 i = 0; i < existingBookingIds.length; i++) {
            Booking storage existing = bookings[existingBookingIds[i]];

            // Skip cancelled bookings — those slots are free again
            if (existing.cancelled) continue;

            // Overlap condition: newStart < existingEnd AND newEnd > existingStart
            bool overlaps = (_startTime < existing.endTime) && (_endTime > existing.startTime);
            require(!overlaps, "CampusBooking: Time slot overlaps with an existing booking");
        }

        // ── Create Booking ───────────────────────────
        bookingCount++;
        bookings[bookingCount] = Booking({
            id: bookingCount,
            assetId: _assetId,
            user: msg.sender,
            startTime: _startTime,
            endTime: _endTime,
            amountPaid: msg.value,
            cancelled: false
        });

        // Index the booking by asset and by user
        assetBookings[_assetId].push(bookingCount);
        userBookings[msg.sender].push(bookingCount);

        emit BookingCreated(bookingCount, _assetId, msg.sender, _startTime, _endTime, msg.value);
    }

    // ─────────────────────────────────────────────
    //  CANCELLATION FUNCTIONS
    // ─────────────────────────────────────────────

    /**
     * @notice Cancel a booking
     * @dev Admin → 100% refund. User → 100% if >24h before start, else 50%.
     * @param _bookingId ID of the booking to cancel
     */
    function cancelBooking(uint256 _bookingId) external {
        Booking storage booking = bookings[_bookingId];

        require(booking.id != 0, "CampusBooking: Booking does not exist");
        require(!booking.cancelled, "CampusBooking: Booking already cancelled");

        // Only admin or the booking owner can cancel
        require(
            msg.sender == admin || msg.sender == booking.user,
            "CampusBooking: Not authorized to cancel this booking"
        );

        booking.cancelled = true;

        uint256 refundAmount;

        if (msg.sender == admin) {
            // ── Admin Cancel: 100% refund ────────────
            refundAmount = booking.amountPaid;
        } else {
            // ── User Cancel: refund depends on timing ─
            uint256 timeUntilStart = 0;
            if (booking.startTime > block.timestamp) {
                timeUntilStart = booking.startTime - block.timestamp;
            }

            if (timeUntilStart > 24 hours) {
                // More than 24 hours before start → full refund
                refundAmount = booking.amountPaid;
            } else {
                // Within 24 hours of start → 50% refund
                refundAmount = booking.amountPaid / 2;
            }
        }

        emit BookingCancelled(_bookingId, msg.sender);

        // ── Issue Refund ─────────────────────────────
        if (refundAmount > 0) {
            (bool success, ) = payable(booking.user).call{value: refundAmount}("");
            require(success, "CampusBooking: Refund transfer failed");
            emit RefundIssued(booking.user, refundAmount);
        }
    }

    // ─────────────────────────────────────────────
    //  VIEW FUNCTIONS
    // ─────────────────────────────────────────────

    /**
     * @notice Get all booking IDs for a given user
     */
    function getUserBookings(address _user) external view returns (uint256[] memory) {
        return userBookings[_user];
    }

    /**
     * @notice Get all booking IDs for a given asset
     */
    function getAssetBookings(uint256 _assetId) external view returns (uint256[] memory) {
        return assetBookings[_assetId];
    }

    /**
     * @notice Get full details of a booking by ID
     */
    function getBooking(uint256 _bookingId) external view returns (Booking memory) {
        return bookings[_bookingId];
    }

    /**
     * @notice Get full details of an asset by ID
     */
    function getAsset(uint256 _assetId) external view returns (Asset memory) {
        return assets[_assetId];
    }

    /**
     * @notice Returns whether an address is a registered user
     */
    function isRegistered(address _user) external view returns (bool) {
        return registeredUsers[_user];
    }

    /**
     * @notice Retrieve all assets (returns array of Asset structs 1..assetCount)
     */
    function getAllAssets() external view returns (Asset[] memory) {
        Asset[] memory result = new Asset[](assetCount);
        for (uint256 i = 1; i <= assetCount; i++) {
            result[i - 1] = assets[i];
        }
        return result;
    }

    // ─────────────────────────────────────────────
    //  FALLBACK — reject accidental ETH transfers
    // ─────────────────────────────────────────────
    receive() external payable {
        revert("CampusBooking: Direct ETH transfers not allowed");
    }
}
