// Student dashboard functionality

// Student dashboard functionality

let studentData = null;
let requests = [];

// Load student data and requests
async function loadStudentDashboard() {
    const session = await checkAuth();
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    try {
        // Load student profile
        const { data: student, error: studentError } = await supabase
            .from('students')
            .select('*')
            .eq('id', session.user.id)
            .single();

        if (studentError) {
            // If student record doesn't exist, create it from auth data
            const { data: authUser } = await supabase.auth.getUser();
            if (authUser.user) {
                const { error: insertError } = await supabase
                    .from('students')
                    .insert([{
                        id: authUser.user.id,
                        full_name: authUser.user.user_metadata.full_name || 'Student',
                        student_id: authUser.user.user_metadata.student_id || 'N/A',
                        email: authUser.user.email,
                        course: 'Not set',
                        year_level: 'Not set',
                        role: 'student'
                    }]);

                if (!insertError) {
                    // Reload student data
                    const { data: newStudent } = await supabase
                        .from('students')
                        .select('*')
                        .eq('id', session.user.id)
                        .single();
                    
                    studentData = newStudent;
                }
            }
        } else {
            studentData = student;
        }

        if (studentData) {
            displayStudentInfo(studentData);
            await loadStudentRequests();
            setupRealtimeUpdates();
        }

    } catch (error) {
        console.error('Error loading dashboard:', error);
        showToast('Error loading dashboard data', 'error');
    }
}


// Display student information
function displayStudentInfo(student) {
    const nameElement = document.getElementById('studentName');
    const detailsElement = document.getElementById('studentDetails');

    if (nameElement) {
        nameElement.textContent = student.full_name;
    }

    if (detailsElement) {
        detailsElement.textContent = `Student ID: ${student.student_id} | ${student.course} - ${student.year_level}`;
    }
}

// Load student document requests
async function loadStudentRequests() {
    try {
        const { data: requestsData, error } = await supabase
            .from('document_requests')
            .select('*')
            .eq('student_id', studentData.id)
            .order('date_requested', { ascending: false });

        if (error) throw error;

        requests = requestsData || [];
        displayRequests(requests);

    } catch (error) {
        console.error('Error loading requests:', error);
        showToast('Error loading requests', 'error');
    }
}

// Display requests in table
function displayRequests(requestsToDisplay) {
    const tableBody = document.getElementById('requestsTableBody');
    
    if (!tableBody) return;

    if (requestsToDisplay.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" class="no-requests">No document requests found</td></tr>';
        return;
    }

    tableBody.innerHTML = requestsToDisplay.map(request => `
        <tr>
            <td>${request.document_type}</td>
            <td>${request.purpose || '-'}</td>
            <td>${formatDate(request.date_requested)}</td>
            <td><span class="status-badge status-${request.status.toLowerCase()}">${request.status}</span></td>
            <td class="action-buttons">
                ${request.status === 'Pending' ? `
                    <button class="btn btn-outline btn-sm" onclick="editRequest('${request.id}')">Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="cancelRequest('${request.id}')">Cancel</button>
                ` : '-'}
            </td>
        </tr>
    `).join('');
}

// Submit new document request
async function handleNewRequest(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const documentType = formData.get('documentType');
    const purpose = formData.get('purpose');

    try {
        const { data, error } = await supabase
            .from('document_requests')
            .insert([{
                student_id: studentData.id,
                document_type: documentType,
                purpose: purpose,
                status: 'Pending'
            }]);

        if (error) throw error;

        showToast('Document request submitted successfully!');
        event.target.reset();
        await loadStudentRequests();

    } catch (error) {
        console.error('Error submitting request:', error);
        showToast('Error submitting request', 'error');
    }
}

// Edit pending request
async function editRequest(requestId) {
    const request = requests.find(r => r.id === requestId);
    if (!request) return;

    // Populate the edit modal
    document.getElementById('editRequestId').value = requestId;
    document.getElementById('editDocumentType').value = request.document_type;
    document.getElementById('editPurpose').value = request.purpose || '';

    // Show the modal
    showModal('editModal');
}

// Cancel pending request
async function cancelRequest(requestId) {
    const request = requests.find(r => r.id === requestId);
    if (!request) return;

    // Populate the delete modal
    document.getElementById('deleteRequestDetails').innerHTML = `
        <p><strong>Document Type:</strong> ${request.document_type}</p>
        <p><strong>Purpose:</strong> ${request.purpose || 'Not specified'}</p>
        <p><strong>Date Requested:</strong> ${formatDate(request.date_requested)}</p>
    `;

    // Set up the confirm delete button
    const confirmBtn = document.getElementById('confirmDelete');
    confirmBtn.onclick = () => confirmCancel(requestId);

    // Show the modal
    showModal('deleteModal');
}
// Confirm cancel request
async function confirmCancel(requestId) {
    try {
        const { error } = await supabase
            .from('document_requests')
            .delete()
            .eq('id', requestId);

        if (error) throw error;

        showToast('Request cancelled successfully!');
        hideModal('deleteModal');
        await loadStudentRequests();
        await loadStudentStats(); // Refresh stats too

    } catch (error) {
        console.error('Error cancelling request:', error);
        showToast('Error cancelling request', 'error');
    }
}
// Modal management functions
function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden'; // Prevent background scrolling
    }
}

function hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = ''; // Restore scrolling
    }
}
// Close modal when clicking outside
function setupModalCloseHandlers() {
    // Close modals when clicking the X
    document.querySelectorAll('.close-modal').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            const modal = this.closest('.modal');
            if (modal) {
                hideModal(modal.id);
            }
        });
    });

    // Close modals when clicking outside
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                hideModal(this.id);
            }
        });
    });

    // Cancel buttons
    document.getElementById('cancelEdit')?.addEventListener('click', function() {
        hideModal('editModal');
    });

    document.getElementById('cancelDelete')?.addEventListener('click', function() {
        hideModal('deleteModal');
    });

    // Edit form submission
    document.getElementById('editRequestForm')?.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const requestId = document.getElementById('editRequestId').value;
        const documentType = document.getElementById('editDocumentType').value;
        const purpose = document.getElementById('editPurpose').value;

        try {
            const { error } = await supabase
                .from('document_requests')
                .update({
                    document_type: documentType,
                    purpose: purpose
                })
                .eq('id', requestId);

            if (error) throw error;

            showToast('Request updated successfully!');
            hideModal('editModal');
            await loadStudentRequests();

        } catch (error) {
            console.error('Error updating request:', error);
            showToast('Error updating request', 'error');
        }
    });
}

// Add keyboard support (ESC key to close modals)
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal').forEach(modal => {
            if (modal.style.display === 'block') {
                hideModal(modal.id);
            }
        });
    }
});

// Filter and search requests
function setupSearchFilter() {
    const searchInput = document.getElementById('searchRequests');
    const statusFilter = document.getElementById('statusFilter');

    if (searchInput) {
        searchInput.addEventListener('input', filterRequests);
    }

    if (statusFilter) {
        statusFilter.addEventListener('change', filterRequests);
    }
}

function filterRequests() {
    const searchTerm = document.getElementById('searchRequests').value.toLowerCase();
    const statusFilter = document.getElementById('statusFilter').value;

    let filtered = requests;

    if (searchTerm) {
        filtered = filtered.filter(request => 
            request.document_type.toLowerCase().includes(searchTerm) ||
            (request.purpose && request.purpose.toLowerCase().includes(searchTerm))
        );
    }

    if (statusFilter) {
        filtered = filtered.filter(request => request.status === statusFilter);
    }

    displayRequests(filtered);
}

// Set up real-time updates
// Enhanced real-time updates
function setupRealtimeUpdates() {
    const channel = supabase
        .channel('student_dashboard_updates')
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'document_requests',
                filter: `student_id=eq.${studentData.id}`
            },
            async (payload) => {
                console.log('Real-time update received:', payload);
                // Refresh both stats and requests when any change happens
                await Promise.all([
                    loadStudentStats(),
                    loadStudentRequests()
                ]);
                showToast('Request status updated', 'success');
            }
        )
        .subscribe();

    return channel;
}

// Initialize student dashboard
document.addEventListener('DOMContentLoaded', async function() {
    // Check if user is authenticated and is a student
    const session = await checkAuth();
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    // Verify user is a student
    const { data: student } = await supabase
        .from('students')
        .select('id')
        .eq('id', session.user.id)
        .single();

    if (!student) {
        showToast('Access denied. Student account required.', 'error');
        await supabase.auth.signOut();
        setTimeout(() => {
            window.location.href = 'login.html';
        }, 2000);
        return;
    }

    // Load dashboard data
    await loadStudentDashboard();
    setupSearchFilter();
    setupModalCloseHandlers(); // Add this line

    // New request form
    const requestForm = document.getElementById('requestForm');
    if (requestForm) {
        requestForm.addEventListener('submit', handleNewRequest);
    }
});

// Add to student.js - Print student's own request
// Print student's own request
async function printStudentRequest(requestId) {
    try {
        console.log('Printing request:', requestId);
        
        // Get the current student data first
        const session = await checkAuth();
        if (!session) {
            showToast('Please login again', 'error');
            return;
        }

        // Get student data
        const { data: currentStudent, error: studentError } = await supabase
            .from('students')
            .select('*')
            .eq('id', session.user.id)
            .single();

        if (studentError) {
            throw new Error('Could not load student data');
        }

        // Get request details
        const { data: request, error } = await supabase
            .from('document_requests')
            .select('*')
            .eq('id', requestId)
            .eq('student_id', session.user.id)
            .single();

        if (error) throw error;

        // Create print window
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Document Request - ${currentStudent.full_name}</title>
                <style>
                    body { 
                        font-family: Arial, sans-serif; 
                        margin: 20px; 
                        line-height: 1.6;
                    }
                    .header { 
                        text-align: center; 
                        margin-bottom: 30px; 
                        border-bottom: 2px solid #333; 
                        padding-bottom: 10px; 
                    }
                    .school-name {
                        font-size: 24px;
                        font-weight: bold;
                        color: #333;
                        margin-bottom: 5px;
                    }
                    .document-title {
                        font-size: 18px;
                        color: #666;
                    }
                    .details { 
                        margin: 30px 0; 
                    }
                    .detail-row { 
                        margin: 12px 0; 
                        padding: 8px 0;
                        border-bottom: 1px solid #eee;
                    }
                    .label { 
                        font-weight: bold; 
                        display: inline-block; 
                        width: 180px; 
                        color: #333;
                    }
                    .value {
                        color: #555;
                    }
                    .footer { 
                        margin-top: 50px; 
                        text-align: center; 
                        border-top: 1px solid #333; 
                        padding-top: 20px;
                        color: #666;
                        font-size: 14px;
                    }
                    .status-badge {
                        padding: 4px 12px;
                        border-radius: 20px;
                        font-weight: bold;
                        font-size: 12px;
                    }
                    .status-pending { background: #fef3c7; color: #92400e; }
                    .status-processing { background: #dbeafe; color: #1e40af; }
                    .status-ready { background: #dcfce7; color: #166534; }
                    .status-released { background: #f3f4f6; color: #374151; }
                    @media print {
                        body { margin: 15mm; }
                        .no-print { display: none; }
                        .header { margin-bottom: 20px; }
                    }
                    @page {
                        margin: 15mm;
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="school-name">DATAMEX COLLEGE OF SAINT ADELINE</div>
                    <div class="document-title">Document Request Receipt</div>
                </div>
                
                <div class="details">
                    <div class="detail-row">
                        <span class="label">Request ID:</span>
                        <span class="value">${request.id.substring(0, 8)}...</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Student Name:</span>
                        <span class="value">${currentStudent.full_name}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Student ID:</span>
                        <span class="value">${currentStudent.student_id}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Course & Year:</span>
                        <span class="value">${currentStudent.course} - ${currentStudent.year_level}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Document Type:</span>
                        <span class="value">${request.document_type}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Purpose:</span>
                        <span class="value">${request.purpose || 'Not specified'}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Date Requested:</span>
                        <span class="value">${formatDate(request.date_requested)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Current Status:</span>
                        <span class="value">
                            <span class="status-badge status-${request.status.toLowerCase()}">
                                ${request.status}
                            </span>
                        </span>
                    </div>
                </div>
                
                <div class="footer">
                    <p><strong>Registrar Request Management System (RRMS)</strong></p>
                    <p>Generated on: ${new Date().toLocaleDateString('en-US', { 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    })}</p>
                    <p>This is an automated receipt. Please present this at the Registrar's Office.</p>
                </div>
                
                <div class="no-print" style="margin-top: 30px; text-align: center;">
                    <button onclick="window.print()" style="padding: 12px 24px; background: #007bff; color: white; border: none; border-radius: 5px; cursor: pointer; font-size: 16px; margin: 5px;">
                        🖨️ Print Receipt
                    </button>
                    <button onclick="window.close()" style="padding: 12px 24px; background: #6c757d; color: white; border: none; border-radius: 5px; cursor: pointer; font-size: 16px; margin: 5px;">
                        ❌ Close
                    </button>
                </div>

                <script>
                    // Auto-print after 1 second if wanted
                    // setTimeout(() => { window.print(); }, 1000);
                </script>
            </body>
            </html>
        `);
        
        printWindow.document.close();
        
        // Focus the print window
        printWindow.focus();
        
        showToast('Print window opened successfully');
        
    } catch (error) {
        console.error('Error printing request:', error);
        showToast('Error generating print receipt: ' + error.message, 'error');
    }
}

// Update the student requests table to include print button
// Display requests in table (make sure this stays the same)
function displayRequests(requestsToDisplay) {
    const tableBody = document.getElementById('requestsTableBody');
    
    if (!tableBody) return;

    if (requestsToDisplay.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" class="no-requests">No document requests found</td></tr>';
        return;
    }

    tableBody.innerHTML = requestsToDisplay.map(request => `
        <tr>
            <td>${request.document_type}</td>
            <td>${request.purpose || '-'}</td>
            <td>${formatDate(request.date_requested)}</td>
            <td><span class="status-badge status-${request.status.toLowerCase()}">${request.status}</span></td>
            <td class="action-buttons">
                <button class="btn btn-primary btn-sm" onclick="printStudentRequest('${request.id}')">Print</button>
                ${request.status === 'Pending' ? `
                    <button class="btn btn-outline btn-sm" onclick="editRequest('${request.id}')">Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="cancelRequest('${request.id}')">Cancel</button>
                ` : ''}
            </td>
        </tr>
    `).join('');
}

// Load student statistics
async function loadStudentStats() {
    try {
        const { data: requests, error } = await supabase
            .from('document_requests')
            .select('status')
            .eq('student_id', studentData.id);

        if (error) throw error;

        const stats = {
            pending: requests.filter(r => r.status === 'Pending').length,
            processing: requests.filter(r => r.status === 'Processing').length,
            ready: requests.filter(r => r.status === 'Ready').length,
            released: requests.filter(r => r.status === 'Released').length
        };

        updateStudentStatsDisplay(stats);

    } catch (error) {
        console.error('Error loading student stats:', error);
    }
}

// Update student stats display with animation
function updateStudentStatsDisplay(stats) {
    animateStudentCounter('pendingCount', stats.pending);
    animateStudentCounter('processingCount', stats.processing);
    animateStudentCounter('readyCount', stats.ready);
    animateStudentCounter('releasedCount', stats.released);
}

// Animate counter for student dashboard
function animateStudentCounter(elementId, targetValue) {
    const element = document.getElementById(elementId);
    if (!element) return;

    let current = 0;
    const increment = targetValue / 30; // Faster animation
    const timer = setInterval(() => {
        current += increment;
        if (current >= targetValue) {
            clearInterval(timer);
            current = targetValue;
        }
        element.textContent = Math.floor(current);
    }, 30);
}

// Update the loadStudentDashboard function to include stats
async function loadStudentDashboard() {
    const session = await checkAuth();
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    try {
        // Load student profile
        const { data: student, error: studentError } = await supabase
            .from('students')
            .select('*')
            .eq('id', session.user.id)
            .single();

        if (studentError) throw studentError;

        studentData = student;
        displayStudentInfo(student);

        // Load both stats and requests
        await Promise.all([
            loadStudentStats(),
            loadStudentRequests()
        ]);

        // Set up real-time updates
        setupRealtimeUpdates();

    } catch (error) {
        console.error('Error loading dashboard:', error);
        showToast('Error loading dashboard data', 'error');
    }
}

// Update real-time updates to refresh stats too
function setupRealtimeUpdates() {
    const channel = supabase
        .channel('student_dashboard_updates')
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'document_requests',
                filter: `student_id=eq.${studentData.id}`
            },
            async (payload) => {
                console.log('Real-time update received:', payload);
                // Refresh both stats and requests
                await loadStudentStats();
                await loadStudentRequests();
                showToast('Request status updated', 'success');
            }
        )
        .subscribe();

    return channel;
}