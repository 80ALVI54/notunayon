# 🌱 Notunayon (নতুনায়ন)
### Bangladesh's Dedicated Online Biomass Marketplace

**From Agricultural Waste to Economic Opportunity.**

Notunayon is a digital marketplace concept designed to connect agricultural biomass suppliers with potential buyers across Bangladesh. The platform aims to make biomass discovery and trading more accessible by bringing suppliers, buyers and biomass-related opportunities together in one place.

Our vision is to transform underutilized agricultural resources into economic opportunities while supporting a more sustainable and circular economy.

---
<img width="736" height="387" alt="Screenshot 2026-12-05 at 10 10 27 PM" src="https://github.com/user-attachments/assets/4d2eea0d-352d-45eb-8f44-70a959dfc502" />

---

## Table of Contents

- [1. The Problem](#1-the-problem)
- [2. Our Solution](#2-our-solution)
- [3. Key Features](#3-key-features)
- [4. Technology Stack](#4-technology-stack)
- [5. System Architecture](#5-system-architecture)
- [6. Development Setup](#6-development-setup)
- [7. Sustainability Impact](#7-sustainability-impact)
- [8. Future Roadmap](#8-future-roadmap)
- [9. Research & References](#9-research--references)
- [10. Our Vision](#10-our-vision)

---

## 1. The Problem

Bangladesh has significant agricultural biomass resources, but the biomass trading ecosystem faces several challenges:

- **Fragmented Market:** Biomass buying and selling often depend on scattered and informal connections.
- **Limited Market Access:** Suppliers struggle to reach potential industrial buyers.
- **Difficult Sourcing:** Buyers face challenges locating suitable biomass suppliers.
- **Lack of Transparency:** Comparing available products, quantities and prices can be difficult.
- **Underutilized Resources:** Agricultural residues have opportunities for more productive utilization.

## 2. Our Solution

Notunayon aims to establish a dedicated online marketplace for agricultural biomass in Bangladesh.

The platform is designed to:

- Connect biomass suppliers with potential buyers.
- Provide a centralized space for biomass product listings.
- Help buyers discover and explore available biomass resources.
- Simplify product discovery and supplier connections.
- Encourage productive utilization of agricultural biomass.

---
<img width="1451" height="784" alt="Screenshot 2026-12-05 at 10 11 52 PM" src="https://github.com/user-attachments/assets/6716ed38-e844-4488-aa37-d6800723bcd3" />


## 3. Key Features

- **Digital Biomass Marketplace:** A dedicated platform for agricultural biomass discovery and trading.
- **User Registration and Login:** Interfaces for users to access the platform.
- **Role-Based Experiences:** Separate experiences for different marketplace participants.
- **Product Listings:** Interfaces for presenting biomass products and their information.
- **Product Discovery:** Marketplace browsing and available search or filtering functionality.
- **Responsive Interface:** A modern interface designed for convenient navigation.
- **Multilingual Experience:** English and Bangla language support.
<img width="1437" height="793" alt="Screenshot 2026-12-05 at 10 12 16 PM" src="https://github.com/user-attachments/assets/84b78c97-32e4-46dc-a1aa-2747c6bc05af" />

<img width="1416" height="729" alt="Screenshot 2026-12-05 at 10 12 40 PM" src="https://github.com/user-attachments/assets/8c6b7827-cca0-460b-81be-4eb8fd6e52f7" />

*Note: Feature availability and integration status depend on the current implementation. Planned backend functionality is not represented as an existing production service.*

---

## 4. Technology Stack

| Technology | Purpose |
|---|---|
| React 19 | Frontend user interface |
| TypeScript | Type-safe development |
| Vite | Development and build tooling |
| Tailwind CSS 4 | Styling and responsive UI |
| React Router | Client-side navigation |
| i18next | Multilingual support |
| Leaflet | Interactive mapping functionality |
| Node.js 24 (built-in HTTP) | Backend API and static hosting |
| SQLite (`node:sqlite`) | Persistent database (users, listings, offers, orders, messages, admin) |

---

## 5. System Architecture
<img width="1147" height="645" alt="Screenshot 2026-12-05 at 10 13 36 PM" src="https://github.com/user-attachments/assets/c336019d-fafc-41c9-aace-55b83ec8acc6" />


Notunayon includes a production-ready backend in the `server/` folder alongside the React frontend.

- **Authentication and roles:** buyer, seller, and administrator accounts with secure password hashing, cookie sessions, and role/ownership checks.
- **Marketplace:** listings CRUD, categories, search/filter/sort/pagination, image uploads, saved listings, and buyer requests.
- **Offers and orders:** buyers send offers; sellers accept, reject, or counter; accepted offers create orders with real inventory tracking and cancellation restoration.
- **Administration:** seller verification, user suspension, listing moderation, category management, reports, real statistics, audit logs, and platform settings.
- **Persistence:** SQLite database with versioned migrations, demo seed data, and integration tests.

See [API.md](./API.md) for endpoints, [BACKEND.md](./BACKEND.md) for architecture and schema, and [DEVELOPMENT.md](./DEVELOPMENT.md) for setup, testing, and production deployment.

---

## 6. Development Setup

For prerequisites, local installation steps, available npm scripts, tooling configuration, and project directory details, see the [Development Environment Setup Guide](./DEVELOPMENT.md).

---

## 7. Sustainability Impact

Notunayon aligns with:

**United Nations Sustainable Development Goal 12 — Responsible Consumption and Production**

Specifically, **Target 12.5**, which aims to substantially reduce waste generation through prevention, reduction, recycling and reuse by 2030.

By facilitating connections between agricultural biomass suppliers and potential buyers, Notunayon aims to encourage more productive utilization of agricultural resources.

[Learn about UN SDG Target 12.5](https://sdgs.un.org/goals/goal12)

---

## 8. Future Roadmap

- **Backend Development:** Build the backend infrastructure and integrate a persistent database.
- **Marketplace Integration:** Develop complete supplier and buyer workflows.
- **Supplier Onboarding:** Connect with agricultural biomass suppliers across Bangladesh.
- **Nationwide Expansion:** Build a broader digital biomass trading ecosystem.
- **Sustainable Partnerships:** Explore opportunities with biomass processors and industrial buyers.

---

## 9. Research & References

1. Akter et al. (2024). *Techno-economics and environmental sustainability of agricultural biomass-based energy potential.* Applied Energy, 359, 122662. [DOI](https://doi.org/10.1016/j.apenergy.2024.122662)
2. Bangladesh Bureau of Statistics (BBS). [Official Website](https://bbs.gov.bd/)
3. United Nations. [Sustainable Development Goal 12](https://sdgs.un.org/goals/goal12)

---

## 10. Our Vision

To transform the way agricultural biomass is discovered, traded and utilized by building a nationwide digital ecosystem that creates opportunities for suppliers and provides accessible sourcing opportunities for buyers.

**Notunayon — From Agricultural Waste to Economic Opportunity.**

---

*Built with a vision for a more connected and sustainable biomass economy in Bangladesh.*
