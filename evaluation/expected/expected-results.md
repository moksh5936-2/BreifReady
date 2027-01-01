# BriefReady Evaluation - Expected Results

This file contains independently specified expected outcomes for the 20 evaluation fixtures.
These expectations are defined independently from the engine output and should be used
for human review and benchmark validation.

## Expected Results per Request

### 01-salon-booking.txt
- Deliverables: Booking page, Services, Prices (all CONFIRMED)
- Content: Client will provide photo (CONFIRMED)
- Deadline: ASAP (UNCLEAR)
- Payments: Deposits (UNCLEAR/DEFERRED - "maybe take deposits later")
- Readiness: BLOCKED (essential deadline + booking confirmation missing)
- Conflicts: None

### 02-restaurant-website.txt
- Deliverables: Restaurant website, Menu display, Location display, Hours display (all CONFIRMED)
- Features: Online reservations (CONFIRMED), Online takeout ordering (CONFIRMED)
- Exclusions: Delivery (EXCLUDED - "Pickup only")
- Readiness: NEEDS_CLARIFICATION (missing decisions)
- Conflicts: None

### 03-ecommerce-store.txt
- Deliverables: E-commerce website, Product catalog, Shopping cart, Checkout (all CONFIRMED)
- Features: Guest checkout (CONFIRMED), Registered accounts (CONFIRMED), Order tracking (CONFIRMED)
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 04-personal-portfolio.txt
- Deliverables: Portfolio website, Photo gallery (CONFIRMED)
- Features: Contact form (CONFIRMED)
- Exclusions: E-commerce (EXCLUDED - "No e-commerce")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 05-coaching-institute.txt
- Deliverables: Coaching institute website, Course catalog (CONFIRMED)
- Features: Student registration (CONFIRMED), Course payment (CONFIRMED), Instructor profiles (CONFIRMED), Blog (CONFIRMED)
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 06-inventory-management.txt
- Deliverables: Inventory management system (CONFIRMED)
- Features: Stock tracking (CONFIRMED), Barcode scanning (CONFIRMED), Supplier management (CONFIRMED), Low stock alerts (CONFIRMED), Inventory reports (CONFIRMED)
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 07-event-registration.txt
- Deliverables: Event registration website (CONFIRMED)
- Features: Event listings (CONFIRMED), Ticket purchase (CONFIRMED), Attendee management (CONFIRMED), Email confirmations (CONFIRMED), Event calendar (CONFIRMED)
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 08-service-marketplace.txt
- Deliverables: Service marketplace platform (CONFIRMED)
- Features: Service provider listings (CONFIRMED), Customer booking (CONFIRMED), Reviews and ratings (CONFIRMED), Payment processing (CONFIRMED), Provider dashboard (CONFIRMED)
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 09-digital-agency.txt
- Deliverables: Digital agency website (CONFIRMED)
- Features: Services offered (CONFIRMED), Case studies (CONFIRMED), Team members (CONFIRMED), Contact form (CONFIRMED), Blog (CONFIRMED)
- Exclusions: E-commerce (EXCLUDED - "No e-commerce")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 10-appointment-management.txt
- Deliverables: Appointment management system (CONFIRMED)
- Features: Patient scheduling (CONFIRMED), Doctor availability (CONFIRMED), Email reminders (CONFIRMED), Patient records (CONFIRMED)
- Exclusions: Online payments (EXCLUDED - "No online payments")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 11-photography-website.txt
- Deliverables: Photography website, Wedding photo gallery (CONFIRMED)
- Features: Packages and pricing (CONFIRMED), Contact form (CONFIRMED)
- Exclusions: Online booking (EXCLUDED - "No online booking")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 12-gym-membership.txt
- Deliverables: Gym membership application (CONFIRMED)
- Features: Membership plans (CONFIRMED), Class schedule (CONFIRMED), Member sign-in (CONFIRMED)
- Exclusions: Online payments (EXCLUDED - "No online payments")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 13-property-listing.txt
- Deliverables: Property listing website (CONFIRMED)
- Features: Property search (CONFIRMED), Agent profiles (CONFIRMED), Contact agent form (CONFIRMED)
- Exclusions: Online booking (EXCLUDED - "No online booking")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 14-online-learning.txt
- Deliverables: Online learning platform (CONFIRMED)
- Features: Course catalog (CONFIRMED), Student enrollment (CONFIRMED), Progress tracking (CONFIRMED), Instructor dashboard (CONFIRMED)
- Exclusions: Certificates (EXCLUDED - "No certificates")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 15-food-ordering.txt
- Deliverables: Food ordering application (CONFIRMED)
- Features: Menu browsing (CONFIRMED), Cart and checkout (CONFIRMED), Restaurant selection (CONFIRMED), Delivery address (CONFIRMED)
- Exclusions: Driver assignment (EXCLUDED - "No driver assignment")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 16-local-business.txt
- Deliverables: Local business website (CONFIRMED)
- Features: About us (CONFIRMED), Services offered (CONFIRMED), Contact form (CONFIRMED), Business hours (CONFIRMED), Location map (CONFIRMED)
- Exclusions: E-commerce (EXCLUDED - "No e-commerce")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 17-student-management.txt
- Deliverables: Student management application (CONFIRMED)
- Features: Student records (CONFIRMED), Grade tracking (CONFIRMED), Attendance (CONFIRMED), Teacher dashboard (CONFIRMED), Parent portal (CONFIRMED)
- Exclusions: Online payments (EXCLUDED - "No online payments")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 18-freelance-order.txt
- Deliverables: Freelance order management (CONFIRMED)
- Features: Client orders (CONFIRMED), Project tracking (CONFIRMED), Deliverable uploads (CONFIRMED), Payment tracking (CONFIRMED)
- Exclusions: Online payments (EXCLUDED - "No online payments")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 19-travel-booking.txt
- Deliverables: Travel booking website (CONFIRMED)
- Features: Destination listings (CONFIRMED), Hotel booking (CONFIRMED), Flight search (CONFIRMED)
- Exclusions: Car rental (EXCLUDED - "No car rental")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

### 20-community-event.txt
- Deliverables: Community event platform (CONFIRMED)
- Features: Event creation (CONFIRMED), RSVP management (CONFIRMED), Volunteer sign-up (CONFIRMED), Event calendar (CONFIRMED)
- Exclusions: Ticket sales (EXCLUDED - "Free community events only")
- Readiness: NEEDS_CLARIFICATION
- Conflicts: None

## Evaluation Metrics

- Explicit deliverable recall: Count of correctly identified deliverables / Total expected deliverables
- Unsupported checklist count: Count of confirmed deliverables with no source evidence
- Contradiction detection: Count of correctly detected contradictions / Total expected contradictions
- Exclusion handling accuracy: Count of correctly excluded requirements / Total expected exclusions
- Deferred scope handling: Count of correctly deferred requirements / Total expected deferrals
- Scope change classification: N/A (static requests only)
- Incorrect readiness: Count of incorrect readiness states / Total requests

## Target Thresholds

- Explicit deliverable recall: >= 90%
- Unsupported checklist count: 0
- Contradiction detection: >= 90%
- Exclusion handling accuracy: >= 90%