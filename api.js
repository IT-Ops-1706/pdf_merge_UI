/**
 * ===================================
 * API SERVICE LAYER
 * All backend communication
 * ===================================
 */

class ApiService {
    /**
     * Load API configuration from backend
     */
    static async loadConfig() {
        try {
            console.log('[CONFIG] Loading API configuration...');
            const response = await fetch(CONFIG.getUrl('CONFIG'));
            if (response.ok) {
                appState.apiConfig = await response.json();
                console.log('[CONFIG] API configuration loaded:', appState.apiConfig);
            } else {
                console.error('[CONFIG] Failed to load API configuration');
                alert('CRITICAL: Failed to load API configuration. Application cannot function without config.json');
                throw new Error('Configuration loading failed');
            }
        } catch (error) {
            console.error('[CONFIG] Error loading configuration:', error);
            alert('CRITICAL: Error loading API configuration. Application cannot function without config.json');
            throw error;
        }
    }

    /**
     * Get API URL for a specific service
     */
    static getApiUrl(service) {
        if (!appState.apiConfig) {
            const error = `Configuration not loaded, cannot get ${service} API URL`;
            console.error(`[CONFIG] ${error}`);
            throw new Error(error);
        }
        const url = appState.apiConfig.api_endpoints[service].url;
        console.log(`[CONFIG] Using ${service} API URL: ${url}`);
        return url;
    }

    /**
     * Get auth token for a specific service
     */
    static getAuthToken(service) {
        if (!appState.apiConfig) {
            const error = `Configuration not loaded, cannot get ${service} auth token`;
            console.error(`[CONFIG] ${error}`);
            throw new Error(error);
        }
        return appState.apiConfig.api_endpoints[service].auth_token;
    }

    /**
     * Load all documents from backend
     */
    static async loadDocuments() {
        try {
            const response = await fetch(CONFIG.getUrl('DOCUMENTS'));
            if (response.ok) {
                const data = await response.json();
                appState.docData = data.documents || [];
            } else {
                console.warn('Failed to load documents from API, using empty array');
                appState.docData = [];
            }
        } catch (error) {
            console.error('Error loading documents:', error);
            appState.docData = [];
        }
    }

    /**
     * Read file from server and convert to base64
     */
    static async readFileAsBase64(filename) {
        try {
            const response = await fetch(`document/${filename}`);
            if (!response.ok) {
                throw new Error(`Failed to fetch ${filename}`);
            }
            const blob = await response.blob();
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => {
                    const base64 = reader.result.split(',')[1];
                    resolve(base64);
                };
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        } catch (error) {
            console.error(`Error reading file ${filename}:`, error);
            throw error;
        }
    }

    /**
     * Upload file to backend
     */
    static async uploadFile(file) {
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(CONFIG.getUrl('UPLOAD'), {
            method: 'POST',
            body: formData
        });

        if (!response.ok) throw new Error('Upload failed');
        return await response.json();
    }

    /**
     * Upload tax invoice with optional signing
     */
    static async uploadTaxInvoice(file) {
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(CONFIG.getUrl('UPLOAD_TAX_INVOICE'), {
            method: 'POST',
            body: formData
        });

        if (!response.ok) throw new Error('Tax invoice upload failed');
        return await response.json();
    }

    /**
     * Submit document to print queue
     */
    static async submitPrintJob(filename, docType, fileContent) {
        const printUrl = ApiService.getApiUrl('print');
        const authToken = ApiService.getAuthToken('print');

        const response = await fetch(`${printUrl}/print-queue`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': authToken
            },
            body: JSON.stringify({
                filename: filename,
                docType: docType,
                fileContent: fileContent
            })
        });

        if (!response.ok) throw new Error('Print job submission failed');
        return await response.json();
    }

    /**
     * Print document (blocking - waits for completion)
     */
    static async printDocument(filename, docType, fileContent) {
        const response = await fetch(CONFIG.getUrl('PRINT'), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                filename: filename,
                docType: docType,
                fileContent: fileContent,
            }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`Print failed for ${filename}: ${errorData.detail}`);
        }

        return await response.json();
    }

    /**
     * Check print job status
     */
    static async checkPrintJobStatus(jobId) {
        const printUrl = ApiService.getApiUrl('print');
        const authToken = ApiService.getAuthToken('print');

        const response = await fetch(`${printUrl}/job-status/${jobId}`, {
            headers: { 'Authorization': authToken }
        });

        if (!response.ok) throw new Error('Failed to get job status');
        return await response.json();
    }

    /**
     * Save printed PDF to backend
     */
    static async savePrintedPDF(filename, fileContent, jobId) {
        const response = await fetch(CONFIG.getUrl('SAVE_PRINTED_PDF'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                filename: filename,
                fileContent: fileContent,
                jobId: jobId
            })
        });

        if (!response.ok) throw new Error('Failed to save printed PDF');
        return await response.json();
    }

    /**
     * Merge multiple PDFs
     */
    static async mergePDFs(documents) {
        const formData = new FormData();

        documents.forEach((doc) => {
            const binaryString = atob(doc.fileContent);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: 'application/pdf' });
            formData.append('files', blob, doc.filename);
        });

        const mergeUrl = ApiService.getApiUrl('merge');
        const authToken = ApiService.getAuthToken('merge');

        const response = await fetch(`${mergeUrl}/merge-pdfs`, {
            method: "POST",
            headers: { 'Authorization': authToken },
            body: formData,
        });

        if (!response.ok) throw new Error("Merge failed");
        return await response.blob();
    }
}

// ===================================
// PRINT JOB MONITOR
// ===================================

class PrintJobMonitor {
    /**
     * Check status of a print job and update document state
     */
    static async checkJobStatus(jobId) {
        try {
            const status = await ApiService.checkPrintJobStatus(jobId);
            console.log(`[MONITOR] Job ${jobId} status:`, status.status);

            const doc = appState.docData.find(d => d.printJobId === jobId);

            if (doc) {
                if (status.status === 'completed') {
                    console.log(`[MONITOR] Job ${jobId} completed! Saving printed PDF...`);
                    const saveResult = await ApiService.savePrintedPDF(doc.name, status.result, jobId);
                    doc.status = 'Print Completed';
                    delete appState.activePrintJobs[jobId];
                    console.log(`[MONITOR] Job ${jobId} saved successfully`);
                } else if (status.status === 'failed') {
                    console.error(`[MONITOR] Job ${jobId} failed:`, status.error);
                    doc.status = 'Print Failed';
                    delete appState.activePrintJobs[jobId];
                } else if (status.status === 'processing') {
                    console.log(`[MONITOR] Job ${jobId} is processing...`);
                    doc.status = 'Processing';
                } else if (status.status === 'queued') {
                    console.log(`[MONITOR] Job ${jobId} is queued...`);
                    doc.status = 'Print Queued';
                }
            } else {
                console.warn(`[MONITOR] No document found for job ${jobId}`);
            }
            return status;
        } catch (error) {
            console.error(`[STATUS] Error checking job ${jobId}:`, error);
        }
        return null;
    }

    /**
     * Start monitoring active print jobs (polls every 30 seconds)
     */
    static startMonitoring() {
        console.log(`[MONITOR] Starting print job monitoring...`);
        setInterval(async () => {
            const jobIds = Object.keys(appState.activePrintJobs);
            if (jobIds.length === 0) return;

            for (const jobId of jobIds) {
                await PrintJobMonitor.checkJobStatus(jobId);
            }

            // Re-render docs table to show updated status
            if (window.UIRenderer) {
                UIRenderer.renderDocsTable();
            }
        }, 5000); // 5 seconds - faster updates
    }
}
