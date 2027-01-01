# BriefReady Evaluation Dataset

This directory contains 20 fictional client requests across various project categories
for deterministic analysis engine evaluation.

## Request Files

Each request is stored as a plain text file named `<number>-<slug>.txt`:
- `01-salon-booking.txt` - Salon appointment booking
- `02-restaurant-website.txt` - Restaurant website
- `03-ecommerce-store.txt` - E-commerce store
- `04-personal-portfolio.txt` - Personal portfolio
- `05-coaching-institute.txt` - Coaching institute
- `06-inventory-management.txt` - Inventory management
- `07-event-registration.txt` - Event registration
- `08-service-marketplace.txt` - Service marketplace
- `09-digital-agency.txt` - Digital agency website
- `10-appointment-management.txt` - Appointment management
- `11-photography-website.txt` - Photography website
- `12-gym-membership.txt` - Gym membership application
- `13-property-listing.txt` - Property listing website
- `14-online-learning.txt` - Online learning platform
- `15-food-ordering.txt` - Food ordering application
- `16-local-business.txt` - Local business website
- `17-student-management.txt` - Student management application
- `18-freelance-order.txt` - Freelance order management
- `19-travel-booking.txt` - Travel booking website
- `20-community-event.txt` - Community event platform

Each request includes realistic client language with:
- Explicit deliverables
- Ambiguous statements
- Contradictions
- Optional requirements
- Explicit exclusions
- Deferred features
- Missing deadlines
- Missing responsibilities
- Duplicate requirements
- Conditional features

## Usage

Run `npm run evaluate` to run the benchmark and generate results.