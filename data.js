/**
 * ===================================
 * DATA MODELS & CONFIGURATION
 * ===================================
 */

// ===================================
// CENTRALIZED CONFIGURATION
// ===================================

/**
 * Main application configuration
 * Change BACKEND_URL to switch environments (dev/staging/prod)
 */
const CONFIG = {
    // Main backend URL - CHANGE THIS FOR DIFFERENT ENVIRONMENTS
    BACKEND_URL: 'http://127.0.0.1:4000',

    // API endpoints (relative to BACKEND_URL)
    ENDPOINTS: {
        CONFIG: '/config',
        DOCUMENTS: '/documents',
        DOCUMENT: '/document',
        UPLOAD: '/upload',
        UPLOAD_TAX_INVOICE: '/upload-tax-invoice',
        PRINT: '/print',
        SAVE_PRINTED_PDF: '/save-printed-pdf'
    },

    // Helper method to get full URL
    getUrl(endpoint) {
        return `${this.BACKEND_URL}${this.ENDPOINTS[endpoint] || endpoint}`;
    },

    // Helper method to get document URL
    getDocumentUrl(filename) {
        return `${this.BACKEND_URL}/document/${filename}`;
    }
};

// ===================================
// SAMPLE DATA (MVP - Replace with DB in production)
// ===================================

const invoiceData = [
    {
        sl: 1,
        expense: "Stamp Duty",
        invNo: "9232183",
        date: "01-04-2025",
        status: "Payment Complete",
        vendor: "BABAJI SHIVRAM C & C P LTD",
        rimNonRim: "RIM",
        billType: "Normal",
        amount: "160",
        filename: "stampduty_rim_paymennt_challan.pdf",
    },
    {
        sl: 2,
        expense: "THC Payment",
        invNo: "BOMIB2526004260",
        date: "14-04-2025",
        status: "Payment Complete",
        vendor: "AI AIRPORT SERVICES LIMITED-MUM-644",
        rimNonRim: "Non-RIM",
        billType: "PD Account",
        amount: "1743.41",
        filename: "THC_non_rim_invoice.pdf",
    },
    {
        sl: 3,
        expense: "Duty Payment",
        invNo: "2054144582",
        date: "14-04-2025",
        status: "Payment Complete",
        vendor: "Customs-ICEGATE Duty And Penalty",
        rimNonRim: "RIM",
        billType: "Normal",
        amount: "34403",
        filename: "duty_payment_rim_paymentchallan.pdf",
    },
    {
        sl: 4,
        expense: "DO Payment",
        invNo: "IN1BOM251020334",
        date: "03-04-2025",
        status: "Payment Complete",
        vendor: "DSV AIR & SEA PVT LTD",
        rimNonRim: "RIM",
        billType: "Normal",
        amount: "11493.2",
        filename: "DO Payment_rim_invoice.pdf",
    },
];

const pcaData = [
    {
        type: "Lorry Receipt",
        name: "lorryreceipt_pcadoc_tab.pdf",
        user: "Sudhir Salunke",
    },
];

// ===================================
// APPLICATION STATE
// ===================================

class AppState {
    constructor() {
        this.docData = [];
        this.rimList = [];
        this.agencyList = [];
        this.apiConfig = null;
        this.activePrintJobs = {};
    }
}

const appState = new AppState();

// ===================================
// BUSINESS LOGIC SERVICE
// ===================================

class BusinessLogicService {
    /**
     * Process document allocation based on business rules
     * - RIM vs Non-RIM classification
     * - Exception handling for THC Payment
     * - Tax invoice insertion
     */
    static processDocumentAllocation() {
        // 1. Add Babaji Tax Invoice as first document in each section
        appState.rimList.push({
            id: 'tax-invoice-ss',
            name: 'Babaji Tax Invoice',
            sourceType: 'Template',
            filename: 'babaji_tax_invoice_template.pdf',
            origin: 'Tax Invoice',
            selected: false,
            isTaxInvoice: true,
        });

        appState.agencyList.push({
            id: 'tax-invoice-sa',
            name: 'Babaji Tax Invoice',
            sourceType: 'Template',
            filename: 'babaji_tax_invoice_template.pdf',
            origin: 'Tax Invoice',
            selected: false,
            isTaxInvoice: true,
        });

        // 2. Process Invoices with RIM/Non-RIM logic
        invoiceData.forEach((inv) => {
            if (inv.status !== "L2 Completed" && inv.status !== "Payment Complete") return;

            // Exception Rule: Non-RIM THC Payment from AI AIRPORT with PD Account goes to RIM
            const isException =
                inv.rimNonRim === "Non-RIM" &&
                inv.expense === "THC Payment" &&
                inv.vendor.includes("AI AIRPORT") &&
                inv.billType === "PD Account";

            // Determine Document Source Type (Challan vs Invoice)
            let docSource = "Invoice";
            if (inv.expense === "Stamp Duty" || inv.expense === "Duty Payment") {
                docSource = "Challan Copy";
            }

            const item = {
                id: `inv-${inv.sl}`,
                name: inv.expense,
                sourceType: docSource,
                filename: inv.filename,
                origin: "Invoice Tracking",
                selected: false,
            };

            // Allocation Logic
            if (inv.rimNonRim === "RIM" || isException) {
                appState.rimList.push(item);
            } else {
                appState.agencyList.push(item);
            }
        });

        // 3. Process Documents Tab - all go to Agency
        appState.docData.forEach((doc) => {
            appState.agencyList.push({
                id: `doc-${doc.sl}`,
                name: doc.type,
                sourceType: "File",
                filename: doc.name,
                origin: "Doc Tab",
                selected: false,
            });
        });

        // 4. Process PCA Docs - all go to Agency
        pcaData.forEach((doc, idx) => {
            appState.agencyList.push({
                id: `pca-${idx}`,
                name: doc.type,
                sourceType: "File",
                filename: doc.name,
                origin: "PCA Tab",
                selected: false,
            });
        });
    }
}
