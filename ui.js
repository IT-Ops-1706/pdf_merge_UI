/**
 * ===================================
 * UI LAYER - DOM Manipulation & Rendering
 * ===================================
 */

// ===================================
// UI RENDERER SERVICE
// ===================================

class UIRenderer {
    /**
     * Render invoice tracking table
     */
    static renderTrackingTable() {
        const tbody = document.getElementById("tracking-table-body");
        tbody.innerHTML = invoiceData
            .map(
                (row) => `
                <tr class="bg-white border-b hover:bg-slate-50">
                    <td class="px-4 py-3 font-medium text-slate-900">${row.sl}</td>
                    <td class="px-4 py-3 font-medium text-blue-600">${row.expense}</td>
                    <td class="px-4 py-3 truncate max-w-xs" title="${row.vendor}">${row.vendor}</td>
                    <td class="px-4 py-3"><span class="bg-green-100 text-green-800 text-xs font-medium px-2.5 py-0.5 rounded">${row.status}</span></td>
                    <td class="px-4 py-3">${row.rimNonRim}</td>
                    <td class="px-4 py-3">${row.billType}</td>
                    <td class="px-4 py-3 font-mono">${row.amount}</td>
                    <td class="px-4 py-3 text-center">
                        <a href="http://localhost:4000/document/${row.filename}" target="_blank" class="text-blue-600 hover:text-blue-800 transition-colors">
                            <i class="fa-solid fa-eye"></i>
                        </a>
                    </td>
                </tr>
            `
            )
            .join("");
    }

    /**
     * Render documents table with status badges
     */
    static renderDocsTable() {
        const tbody = document.getElementById("docs-table-body");
        tbody.innerHTML = appState.docData
            .map((row) => {
                let statusClass = 'bg-gray-100 text-gray-800';
                if (row.status === 'Print Queued') statusClass = 'bg-blue-100 text-blue-800';
                else if (row.status === 'Processing') statusClass = 'bg-yellow-100 text-yellow-800';
                else if (row.status === 'Print Completed') statusClass = 'bg-green-100 text-green-800';
                else if (row.status === 'Print Failed') statusClass = 'bg-red-100 text-red-800';

                let actionLinks = '';
                if (row.type === 'Printed Document') {
                    actionLinks = `<a href="http://localhost:4000/document/${row.name}" target="_blank" class="text-green-600 hover:underline text-xs font-medium">View PDF</a>`;
                } else {
                    actionLinks = `<a href="http://localhost:4000/document/${row.name}" target="_blank" class="text-blue-600 hover:underline text-xs">View</a>`;
                }

                return `
                <tr class="bg-white border-b hover:bg-slate-50">
                    <td class="px-4 py-3">${row.sl}</td>
                    <td class="px-4 py-3 font-medium">${row.type}</td>
                    <td class="px-4 py-3 text-slate-500 text-xs font-mono">${row.name}</td>
                    <td class="px-4 py-3">${row.user}</td>
                    <td class="px-4 py-3">
                        ${row.status ? `<span class="text-xs ${statusClass} px-2 py-1 rounded">${row.status}</span>` : '<span class="text-xs bg-gray-100 text-gray-800 px-2 py-1 rounded">Existing</span>'}
                    </td>
                    <td class="px-4 py-3">${actionLinks}</td>
                </tr>
            `;
            })
            .join("");
    }

    /**
     * Render both merge tables (RIM and Agency)
     */
    static renderMergeTables() {
        UIRenderer.renderList("rim-merge-list", appState.rimList, "rimList");
        UIRenderer.renderList("agency-merge-list", appState.agencyList, "agencyList");
    }

    /**
     * Render a single merge list (RIM or Agency)
     */
    static renderList(elementId, dataList, listName) {
        const tbody = document.getElementById(elementId);
        tbody.innerHTML = "";

        dataList.forEach((item, index) => {
            const isException = item.name === "THC Payment" && listName === "rimList";
            const rowClass = isException ? "bg-yellow-50" : "bg-white";
            const tag = isException ? '<span class="text-[10px] bg-yellow-200 text-yellow-800 px-1 rounded ml-1">Exception</span>' : "";

            const needsSign = ["BOE Copy", "Final OOC Copy", "eGatepass Copy"].includes(item.name);
            const signIcon = needsSign ? '<i class="fa-solid fa-pen-nib text-emerald-500 ml-1" title="Will be digitally signed"></i>' : "";

            const uploadIcon = item.isTaxInvoice
                ? `<button onclick="UploadController.uploadTaxInvoice('${listName}', ${index})" class="text-blue-600 hover:text-blue-800 p-1 ml-2" title="Upload Tax Invoice">
              <i class="fa-solid fa-upload"></i>
            </button>`
                : "";

            const orderBadge = item.selected ? `<span class="bg-blue-100 text-blue-800 text-xs font-bold px-2 py-1 rounded mr-2">#${index + 1}</span>` : "";

            const row = document.createElement("tr");
            row.className = `${rowClass} border-b hover:bg-slate-50 transition-colors`;
            row.innerHTML = `
                    <td class="px-2 py-2">
                        <input type="checkbox" ${item.selected ? "checked" : ""}
                        onchange="MergeController.toggleSelection('${listName}', ${index})"
                        class="w-4 h-4 text-blue-600 rounded focus:ring-blue-500">
                    </td>
                    <td class="px-2 py-2">
                        <div class="font-medium text-slate-700 text-sm">${item.filename || item.name} ${tag} ${signIcon} ${uploadIcon}
                        <a href="http://localhost:4000/document/${item.filename}" target="_blank" class="ml-2 text-slate-400 hover:text-blue-600" title="View Document">
                            <i class="fa-solid fa-eye"></i>
                        </a>
                        </div>
                        <div class="text-xs text-slate-400">${item.origin}</div>
                    </td>
                    <td class="px-2 py-2">
                        <span class="text-xs font-mono bg-slate-100 px-2 py-1 rounded border border-slate-200">${item.sourceType}</span>
                        ${item.isTaxInvoice && item.signed ? '<span class="ml-2 bg-green-100 text-green-800 text-xs font-medium px-2 py-1 rounded">Signed</span>' : ''}
                        ${item.isTaxInvoice && !item.signed ? '<span class="ml-2 bg-orange-100 text-orange-800 text-xs font-medium px-2 py-1 rounded">Unsigned</span>' : ''}
                    </td>
                    <td class="px-2 py-2 text-right flex justify-end items-center gap-1">
                        ${orderBadge}
                        <button onclick="MergeController.moveItem('${listName}', ${index}, -1)" class="text-slate-400 hover:text-blue-600 p-1 disabled:opacity-20" ${index === 0 ? "disabled" : ""}>
                            <i class="fa-solid fa-arrow-up"></i>
                        </button>
                        <button onclick="MergeController.moveItem('${listName}', ${index}, 1)" class="text-slate-400 hover:text-blue-600 p-1 disabled:opacity-20" ${index === dataList.length - 1 ? "disabled" : ""}>
                            <i class="fa-solid fa-arrow-down"></i>
                        </button>
                    </td>
                `;
            tbody.appendChild(row);
        });
    }

    /**
     * Show/hide loader overlay
     */
    static showLoader(title, description) {
        const loader = document.getElementById("loader");
        const loaderTitle = document.getElementById("loader-title");
        const loaderDesc = document.getElementById("loader-desc");

        loaderTitle.innerText = title;
        loaderDesc.innerText = description;
        loader.classList.remove("hidden");
        loader.classList.add("flex");
    }

    static hideLoader() {
        const loader = document.getElementById("loader");
        loader.classList.add("hidden");
        loader.classList.remove("flex");
    }

    /**
     * Show modal with message
     */
    static showModal(title, message, downloadUrl = null, downloadFilename = null) {
        const modal = document.getElementById("modal");
        const downloadBtn = document.getElementById("download-link");

        document.getElementById("modal-title").innerText = title;
        document.getElementById("modal-msg").innerText = message;

        if (downloadUrl && downloadFilename) {
            downloadBtn.href = downloadUrl;
            downloadBtn.download = downloadFilename;
            downloadBtn.classList.remove("hidden");
        } else {
            downloadBtn.classList.add("hidden");
        }

        modal.classList.remove("hidden");
        modal.classList.add("flex");
    }

    static hideModal() {
        document.getElementById("modal").classList.add("hidden");
    }

    /**
     * Show upload modal
     */
    static showUploadModal() {
        document.getElementById('upload-file-input').value = '';
        document.getElementById('print-checkbox').checked = false;
        document.getElementById('upload-modal').classList.remove('hidden');
        document.getElementById('upload-modal').classList.add('flex');
    }

    static hideUploadModal() {
        document.getElementById('upload-modal').classList.add('hidden');
    }
}

// ===================================
// TAB CONTROLLER
// ===================================

class TabController {
    /**
     * Switch between tabs
     */
    static switchTab(tabName) {
        document.querySelectorAll(".tab-content").forEach((el) => el.classList.add("hidden"));
        document.querySelectorAll(".tab-btn").forEach((el) => {
            el.classList.remove("tab-active", "border-b-2", "border-blue-600", "text-blue-600");
            el.classList.add("text-slate-600");
        });

        document.getElementById(`view-${tabName}`).classList.remove("hidden");
        const btn = document.getElementById(`btn-${tabName}`);
        btn.classList.add("tab-active", "border-b-2", "border-blue-600", "text-blue-600");
        btn.classList.remove("text-slate-600");
    }
}

// ===================================
// MERGE CONTROLLER
// ===================================

class MergeController {
    /**
     * Toggle document selection
     */
    static toggleSelection(listName, index) {
        const list = listName === "rimList" ? appState.rimList : appState.agencyList;
        const item = list[index];

        item.selected = !item.selected;
        list.splice(index, 1);

        if (item.selected) {
            let insertIndex = 0;
            for (let i = 0; i < list.length; i++) {
                if (list[i].selected) insertIndex++;
                else break;
            }
            list.splice(insertIndex, 0, item);
        } else {
            list.push(item);
        }

        UIRenderer.renderMergeTables();
    }

    /**
     * Move item up or down in list
     */
    static moveItem(listName, index, direction) {
        const list = listName === "rimList" ? appState.rimList : appState.agencyList;
        const item = list[index];
        list.splice(index, 1);
        list.splice(index + direction, 0, item);
        UIRenderer.renderMergeTables();
    }

    /**
     * Generate merged PDF
     */
    static async generatePDF(type) {
        const list = type === "RIM" ? appState.rimList : appState.agencyList;
        const selectedItems = list.filter((i) => i.selected);

        if (selectedItems.length === 0) {
            alert("Please select at least one document.");
            return;
        }

        try {
            // Step 1: Analyze documents
            const signedDocs = selectedItems.filter(item =>
                ["BOE Copy", "Final OOC Copy", "eGatepass Copy"].includes(item.name)
            );
            const regularDocs = selectedItems.filter(item =>
                !["BOE Copy", "Final OOC Copy", "eGatepass Copy"].includes(item.name)
            );

            UIRenderer.showLoader("Analyzing Documents", `Found ${signedDocs.length} signed docs and ${regularDocs.length} other docs`);
            await new Promise(resolve => setTimeout(resolve, 1000));

            // Step 2: Print signed documents
            let printedSignedDocs = [];
            if (signedDocs.length > 0) {
                UIRenderer.showLoader("Printing Signed Documents", `Printing ${signedDocs.length} signed documents...`);

                const printPromises = signedDocs.map(async (doc) => {
                    const fileContent = await ApiService.readFileAsBase64(doc.filename);
                    const result = await ApiService.printDocument(doc.filename, doc.name, fileContent);
                    return {
                        ...doc,
                        fileContent: result.fileContent,
                        filename: result.filename
                    };
                });

                printedSignedDocs = await Promise.all(printPromises);
                await new Promise(resolve => setTimeout(resolve, 1000));
            }

            // Step 3: Prepare all documents for merge
            const allDocsForMerge = [];

            for (const doc of regularDocs) {
                let fileContent;
                if (doc.fileContent) {
                    fileContent = doc.fileContent;
                } else {
                    fileContent = await ApiService.readFileAsBase64(doc.filename);
                }
                allDocsForMerge.push({
                    filename: doc.filename,
                    docType: doc.name,
                    fileContent: fileContent,
                });
            }

            allDocsForMerge.push(...printedSignedDocs.map(doc => ({
                filename: doc.filename,
                docType: doc.name,
                fileContent: doc.fileContent,
            })));

            // Step 4: Merge all documents
            UIRenderer.showLoader("Merging Final PDF", `Merging ${allDocsForMerge.length} documents...`);
            const blob = await ApiService.mergePDFs(allDocsForMerge);
            const url = window.URL.createObjectURL(blob);

            UIRenderer.hideLoader();
            UIRenderer.showModal(
                `${type} PDF Ready`,
                `Successfully merged ${allDocsForMerge.length} documents.`,
                url,
                `CB00035_${type}_Merged.pdf`
            );

        } catch (error) {
            console.error(error);
            UIRenderer.hideLoader();
            alert("Error processing request: " + error.message);
        }
    }
}

// ===================================
// UPLOAD CONTROLLER
// ===================================

class UploadController {
    /**
     * Handle document upload
     */
    static async handleDocumentUpload() {
        const fileInput = document.getElementById('upload-file-input');
        const printCheckbox = document.getElementById('print-checkbox');
        const file = fileInput.files[0];

        if (!file) {
            alert("Please select a file to upload.");
            return;
        }

        const shouldPrint = printCheckbox.checked;
        UIRenderer.hideUploadModal();
        UIRenderer.showLoader("Uploading Document", `Processing ${file.name}...`);

        try {
            const uploadResult = await ApiService.uploadFile(file);
            console.log(`[UPLOAD] Upload successful:`, uploadResult);

            let printJobId = null;
            if (shouldPrint) {
                UIRenderer.showLoader("Submitting to Print Queue", `Queuing ${uploadResult.filename} for printing...`);

                try {
                    const printResult = await ApiService.submitPrintJob(
                        uploadResult.filename,
                        "pdf",
                        uploadResult.fileContent
                    );
                    printJobId = printResult.job_id;
                    appState.activePrintJobs[printJobId] = true;
                    console.log(`[UPLOAD] Print job queued: ${printJobId}`);
                } catch (error) {
                    console.error(`[UPLOAD] Print service unavailable`);
                }

                await new Promise(resolve => setTimeout(resolve, 1000));
            }

            // Reload documents from backend first
            await ApiService.loadDocuments();

            const newDoc = {
                sl: appState.docData.length + 1,
                type: "Uploaded Document",
                name: uploadResult.filename,
                user: "Shubham Gupta",
                status: shouldPrint ? (printJobId ? "Print Queued" : "Print Failed") : "Uploaded",
                printJobId: printJobId,
                uploadedAt: new Date().toISOString()
            };

            // Add to state AFTER reloading from backend
            appState.docData.push(newDoc);
            UIRenderer.renderDocsTable();
            UIRenderer.hideLoader();

            UIRenderer.showModal(
                "Upload Successful",
                `${uploadResult.originalName} has been uploaded successfully.${shouldPrint ? (printJobId ? `\\n\\nPrint job queued with ID: ${printJobId}` : '') : ''}`
            );

        } catch (error) {
            console.error(`[UPLOAD] Upload failed:`, error);
            UIRenderer.hideLoader();
            alert("Upload failed: " + error.message);
        }
    }

    /**
     * Upload tax invoice
     */
    static async uploadTaxInvoice(listName, index) {
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = '.pdf,.doc,.docx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.bmp,.tiff';
        fileInput.style.display = 'none';

        fileInput.onchange = async function () {
            const file = fileInput.files[0];
            if (!file) return;

            UIRenderer.showLoader("Processing Tax Invoice", `Converting and signing ${file.name}...`);

            try {
                const result = await ApiService.uploadTaxInvoice(file);
                const list = listName === "rimList" ? appState.rimList : appState.agencyList;
                const taxInvoiceItem = list[index];

                taxInvoiceItem.name = result.originalName;
                taxInvoiceItem.filename = result.filename;
                taxInvoiceItem.fileContent = result.fileContent;
                taxInvoiceItem.sourceType = result.signed ? "Uploaded Tax Invoice (Signed)" : "Uploaded Tax Invoice";
                taxInvoiceItem.signed = result.signed;

                UIRenderer.renderMergeTables();
                UIRenderer.hideLoader();
                UIRenderer.showModal(
                    "Tax Invoice Updated",
                    `${result.originalName} has been uploaded${result.signed ? ' and digitally signed' : ' (signing unavailable)'}.`
                );

            } catch (error) {
                console.error(error);
                UIRenderer.hideLoader();
                alert("Upload failed: " + error.message);
            }
        };

        document.body.appendChild(fileInput);
        fileInput.click();
        document.body.removeChild(fileInput);
    }
}

// ===================================
// UTILITY FUNCTIONS
// ===================================

function debugPrintJobs() {
    console.log(`[DEBUG] Active print jobs:`, appState.activePrintJobs);
    console.log(`[DEBUG] Documents:`, appState.docData);
    alert(`Active Print Jobs: ${Object.keys(appState.activePrintJobs).length}\nCheck console for details.`);
}

// ===================================
// APPLICATION INITIALIZATION
// ===================================

async function init() {
    try {
        await ApiService.loadConfig();
        await ApiService.loadDocuments();
        UIRenderer.renderTrackingTable();
        UIRenderer.renderDocsTable();
        BusinessLogicService.processDocumentAllocation();
        UIRenderer.renderMergeTables();
        PrintJobMonitor.startMonitoring();
    } catch (error) {
        console.error('Application initialization failed:', error);
    }
}

// Global function exports for onclick handlers
window.switchTab = TabController.switchTab;
window.toggleSelection = MergeController.toggleSelection;
window.moveItem = MergeController.moveItem;
window.generatePDF = MergeController.generatePDF;
window.showUploadModal = UIRenderer.showUploadModal;
window.handleDocumentUpload = UploadController.handleDocumentUpload;
window.uploadTaxInvoice = UploadController.uploadTaxInvoice;
window.debugPrintJobs = debugPrintJobs;
window.MergeController = MergeController;
window.UploadController = UploadController;
window.UIRenderer = UIRenderer;

// Start the application
init().catch(console.error);
