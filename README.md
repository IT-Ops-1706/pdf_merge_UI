# PDF Utility - Bill Merge MVP

## Project Overview
This is an MVP/Proof-of-Concept for a logistics invoice tracking and bill merging system for Babaji Shivram C&C P Ltd.

**Purpose:** Validate API integration between PDF merge, digital signing, and print services before production development.

---

## Project Structure

```
Main/
├── index_new.html          # Clean HTML structure (use this instead of index.html)
├── styles.css              # All CSS styles
├── data.js                 # Data models, state, and business logic
├── api.js                  # API service layer and print job monitor
├── ui.js                   # UI rendering and DOM manipulation
├── main.py                 # FastAPI backend
├── config.json             # API endpoint configuration
├── documents_metadata.json # Document tracking database
├── requirements.txt        # Python dependencies
├── documents/              # Pre-existing PDF repository
├── uploaded_docs/          # User-uploaded documents
└── temp/                   # Temporary processing files
```

---

## Frontend Architecture

### File Organization:

| File | Purpose | Key Classes |
|------|---------|-------------|
| **data.js** | Data models, state, business logic | `AppState`, `BusinessLogicService` |
| **api.js** | Backend communication | `ApiService`, `PrintJobMonitor` |
| **ui.js** | DOM manipulation, rendering | `UIRenderer`, `TabController`, `MergeController`, `UploadController` |

### Class Responsibilities:

**data.js:**
- `AppState` - Central state management for documents, lists, and config
- `BusinessLogicService` - Document allocation logic (RIM/Non-RIM routing)
- Sample data (invoiceData, pcaData)

**api.js:**
- `ApiService` - All API communication (config, documents, file operations)
- `PrintJobMonitor` - Monitors async print job status

**ui.js:**
- `UIRenderer` - Renders all tables and UI components
- `TabController` - Tab navigation
- `MergeController` - Handles document selection, ordering, and PDF merging
- `UploadController` - Manages file uploads and tax invoice handling

### Key Features:
- ✅ **Separation of Concerns** - Data, API, and UI logic are completely separated
- ✅ **OOP Design** - Clean class-based architecture
- ✅ **Modular** - Easy to extend and modify
- ✅ **Well-documented** - Clear comments and structure
- ✅ **Production-ready patterns** - Ready for dev team handoff

---

## Backend (main.py)

### API Endpoints:

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/` | GET | Serve frontend HTML |
| `/config` | GET | Get API configuration |
| `/document/{filename}` | GET | Serve PDF documents |
| `/documents` | GET | Get all documents with metadata |
| `/upload` | POST | Upload and convert files to PDF |
| `/upload-tax-invoice` | POST | Upload tax invoice with signing |
| `/print` | POST | Print PDF (flatten signatures) |
| `/save-printed-pdf` | POST | Save printed PDF to repository |

---

## Business Logic

### Document Allocation Rules:

**SS Section (Sales Summary - RIM):**
- All RIM expenses from Invoice Tracking
- **Exception:** Non-RIM THC Payment from "AI AIRPORT" with "PD Account" bill type
- Babaji Tax Invoice template

**SA Section (Sales Agreement - Agency):**
- All Non-RIM expenses (except the exception above)
- All documents from Documents Tab
- All PCA documents
- Babaji Tax Invoice template

### Special Handling:
- **BOE Copy, Final OOC Copy, eGatepass Copy** → Auto-printed (signatures flattened) before merging
- **Tax Invoice** → Can be uploaded and digitally signed if Sign API is available

---

## External API Integration

The system integrates with 3 microservices (configured in `config.json`):

| Service | URL | Purpose |
|---------|-----|---------|
| **Merge API** | `http://192.168.6.98:8002` | PDF merging |
| **Sign API** | `http://192.168.6.98:8001` | Digital signatures |
| **Print API** | `http://192.168.6.98:8001` | Flatten signatures |

**Auth Token:** `Bearer BabajiShivram@1706` (all services)

---

## Running the Application

### 1. Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Start Backend
```bash
python main.py
```
Backend runs on: `http://192.168.6.98:4000`

### 3. Access Frontend
Open in browser: `http://192.168.6.98:4000`

---

## File Conversion Support

The system can convert these formats to PDF:
- PDF (passthrough)
- DOC/DOCX (via python-docx + reportlab)
- XLS/XLSX (via openpyxl + reportlab)
- TXT (via reportlab)
- JPG/JPEG/PNG/BMP/TIFF (via Pillow)

---

## Workflow Example

### Typical Merge Flow:
1. User navigates to **Merge Station** tab
2. Selects documents from SS and/or SA sections
3. Clicks "Merge SS Documents" or "Merge SA Documents"
4. System:
   - Identifies signed documents (BOE, OOC, eGatepass)
   - Sends them to Print API to flatten signatures
   - Waits for print completion
   - Merges all documents (printed + regular) via Merge API
   - Returns downloadable merged PDF
5. User downloads final merged PDF

---

## For Production Developers

### What to Keep:
- ✅ API integration patterns (config-driven URLs)
- ✅ Business logic (RIM/Non-RIM allocation, exception rules)
- ✅ Conversion pipeline (format → PDF)
- ✅ Async print queue pattern
- ✅ OOP architecture from `app.js`

### What to Enhance:
- 🔄 Replace hardcoded `invoiceData` with database
- 🔄 Add authentication/authorization
- 🔄 Implement proper logging/monitoring
- 🔄 Replace JSON file with proper database for metadata
- 🔄 Add comprehensive error recovery
- 🔄 Implement audit trails
- 🔄 Use proper job queue (Redis/Celery) instead of polling
- 🔄 Add WebSockets for real-time updates

### UI/UX Improvements:
- 🎨 Migrate to React/Vue for component-based architecture
- 🎨 Implement proper state management (Redux/Vuex)
- 🎨 Add mobile responsiveness
- 🎨 Improve accessibility (WCAG compliance)

---

## MVP Validation Checklist

| Feature | Status |
|---------|--------|
| Multi-format upload | ✅ Tested |
| PDF merging | ✅ Tested |
| Digital signatures | ✅ Tested |
| Signature flattening | ✅ Tested |
| Async print queue | ✅ Tested |
| Business logic | ✅ Validated |
| API orchestration | ✅ Working |

---

## Notes

- This is an **MVP for testing API integration**, not production-ready
- Sample data is hardcoded in `app.js` (invoiceData, pcaData)
- All external API URLs are configured in `config.json`
- Print job monitoring runs every 30 seconds
- Temporary files are stored in `temp/` directory

---

## Contact

For questions about this MVP, contact: **Shubham Gupta**
