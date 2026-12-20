```
## My system: LabaTrack: Laundry Order Tracker

**Developer:** April Guilot (BSIT-3D)

### The problem in my own words
LabaTrack is a web-based laundry order tracking system for a laundry shop near LCC. It digitizes order intake, computes prices automatically, tracks every order through its processing stages, and lets customers check progress remotely with a unique claim code.

### Roles
| Role | What they can do |
| --- | --- |
| Admin | 	Create orders, assign services, manage services, update processing statuses, and view daily sales reports. |
| Customer | View and track their own laundry order history and status details. |
| Public user | 	Look up order progress securely using a unique claim code, without needing an account. |

### Resources (my database tables)
| Resource | Fields |
| --- | --- |
| orders | id, customer_id, weight_kg, service_id, total_amount, claim_code, status, created_at |
| services | id, service_name, price_per_kg |
| status_updates | id, order_id, status_name, updated_at |

### Key feature
The system computes the total price automatically based on garment weight and service type, and allows public status lookups via a unique claim code. This logic is strictly enforced in PHP on the backend to ensure billing and tracking integrity cannot be bypassed on the frontend.

### Rules (who can do what)
- Admin have full privileges to create orders, manage services, and update order statuses.
- Customers are restricted to viewing and accessing only their own personal orders.
- Public users can only view an order's status if they input the exact valid claim code.
```
