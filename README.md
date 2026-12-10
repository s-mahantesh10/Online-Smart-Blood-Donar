# Smart Blood Donor Finder – DSA-Based Full-Stack Application

A three-tier healthcare application that connects patients and hospitals with compatible, available blood donors rapidly during medical emergencies using custom Java Data Structures and Algorithms (DSA).

## System Architecture

```text
+-------------------+       REST / JSON        +-----------------------+       REST / JSON       +-------------------------+
|   React Frontend  | <----------------------> | Node.js + Express API | <---------------------> | Java Spring Boot Engine |
|    (Port 5173)    |     JWT Auth + CORS      |      (Port 5000)      |   Candidate & Graph     |       (Port 8081)       |
+-------------------+                          +-----------------------+      Matching Calls       +-------------------------+
                                                          |
                                                          | mysql2 (Parameterized SQL)
                                                          v
                                               +-----------------------+
                                               |    MySQL Database     |
                                               |  (smart_blood_donor)  |
                                               |      (Port 3306)      |
                                               +-----------------------+
```

## Implemented DSA Algorithms (`dsa-java/src/main/java/com/smartblood/algorithms/`)

| Structure / Algorithm | Purpose in Workflow | Time Complexity | Space Complexity |
| --- | --- | --- | --- |
| **HashMap** (`BloodCompatibilityEngine`) | Preliminary ABO/Rh lookup & O(N) donor bucketing by blood group | O(1) lookup / O(N) bucket | O(N) |
| **Queue** (`CustomRequestQueue`) | Custom linked-list FIFO queue for incoming blood requests | O(1) enqueue / dequeue | O(R) |
| **HashSet** (`BloodCompatibilityEngine` & `DonorMatchingService`) | Prevents duplicate donor selection across compatible groups | O(1) average per donor | O(K) |
| **Priority Queue** (`CustomMinPriorityQueue`) | Custom binary min-heap ranking candidates & Dijkstra vertices | O(log K) insert / extractMin | O(K) |
| **Graph** (`RoadGraph`) | Weighted adjacency-list road network (`road_nodes` + `road_edges`) | O(V + E) construction | O(V + E) |
| **Dijkstra** (`DijkstraRouter`) | Shortest road-network path & distance between donor area and hospital | O((V + E) log V) | O(V + E) |
| **Sorting** (`DonorSorter`) | Custom stable MergeSort for final deterministic candidate ordering | O(K log K) | O(K) |

## Clinical Disclaimer
Any ABO/Rh compatibility and donation interval filtering in this application is a **preliminary screening rule only**. Final blood compatibility, donor eligibility, donation intervals, and transfusion decisions must always be verified by qualified blood-bank professionals. Accepting a request creates an `ACCEPTED_PENDING_SCREENING` record and never auto-confirms a completed donation.

---

## How to Setup & Execute

### 1. MySQL Database Setup
Log into MySQL and execute the schema and seed scripts from the project root:
```powershell
& "C:\Program Files\MySQL\MySQL Server 9.2\bin\mysql.exe" -u root -p
```
Inside `mysql>`:
```sql
SOURCE database/schema.sql;
SOURCE database/seed.sql;
SOURCE database/verify_queries.sql;
EXIT;
```

### 2. Configure Node.js Environment
Copy `backend-node/.env.example` to `backend-node/.env` and set your MySQL password and JWT secret:
```powershell
Copy-Item backend-node\.env.example backend-node\.env
```
Edit `backend-node/.env` (`DB_PASSWORD`, `JWT_SECRET`, and optional SMTP settings).

### 3. Run All Three Services (3 Terminals)

**Terminal 1 — Java DSA Engine (Port 8081):**
```powershell
cd dsa-java
.\mvnw.cmd spring-boot:run
```

**Terminal 2 — Node.js + Express Backend (Port 5000):**
```powershell
cd backend-node
npm start
```

**Terminal 3 — React Frontend (Port 5173):**
```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser!

### 4. Automated Tests
- **Java DSA Unit Tests:** `cd dsa-java; .\mvnw.cmd test`
- **Node.js Backend Tests:** `cd backend-node; npm test`
- **Frontend Production Build:** `cd frontend; npm run build`
- **Postman Collection:** Import `postman/Smart_Blood_Donor_Finder.postman_collection.json`.
