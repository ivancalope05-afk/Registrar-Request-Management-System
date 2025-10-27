// Admin dashboard functionality

let allRequests = [];
let schoolStatus = null;

// Load admin dashboard
// Load admin dashboard
// Load admin dashboard
async function loadAdminDashboard() {
    console.log('Loading admin dashboard...');
    
    // Check if user is authenticated
    const { data: { session } } = await supabase.auth.getSession();
    console.log('Session:', session);
    
    if (!session) {
        console.log('No session, redirecting to admin login...');
        window.location.href = 'admin-login.html';
        return;
    }

    console.log('User authenticated:', session.user.email);
    
    // Check if user is admin - with better error handling
    let admin = null;
    
    try {
        const { data: adminData, error: adminError } = await supabase
            .from('admins')
            .select('*')
            .eq('id', session.user.id)
            .single();

        console.log('Admin check result:', adminData, adminError);

        if (adminError) {
            console.log('Admin check failed, trying without single():', adminError);
            
            // Try without single()
            const { data: adminList, error: listError } = await supabase
                .from('admins')
                .select('*')
                .eq('id', session.user.id);

            console.log('Admin list result:', adminList, listError);
            
            if (!listError && adminList && adminList.length > 0) {
                admin = adminList[0];
                console.log('Admin found via list query:', admin);
            }
        } else {
            admin = adminData;
        }

    } catch (error) {
        console.error('Error checking admin status:', error);
    }

    // TEMPORARY: Allow access even if admin record not found (for testing)
    if (!admin) {
        console.log('⚠️  Admin record not found, but allowing access for testing');
        // Uncomment the line below to enforce admin check:
        // await supabase.auth.signOut();
        // window.location.href = 'index.html';
        // return;
    } else {
        console.log('✅ Admin access confirmed');
    }

    try {
        await Promise.all([
            loadStats(),
            loadAllRequests(),
            loadSchoolStatus()
        ]);

        setupRealtimeUpdates();
        setupEventListeners();

    } catch (error) {
        console.error('Error loading admin dashboard:', error);
        showToast('Error loading dashboard data', 'error');
    }
}

// Load statistics
async function loadStats() {
    try {
        const { data, error } = await supabase
            .from('document_requests')
            .select('status');

        if (error) throw error;

        const stats = {
            pending: data.filter(r => r.status === 'Pending').length,
            processing: data.filter(r => r.status === 'Processing').length,
            ready: data.filter(r => r.status === 'Ready').length,
            released: data.filter(r => r.status === 'Released').length
        };

        updateStatsDisplay(stats);

    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// Update statistics display with animation
function updateStatsDisplay(stats) {
    animateCounter('pendingCount', stats.pending);
    animateCounter('processingCount', stats.processing);
    animateCounter('readyCount', stats.ready);
    animateCounter('releasedCount', stats.released);
}

function animateCounter(elementId, targetValue) {
    const element = document.getElementById(elementId);
    if (!element) return;

    let current = 0;
    const increment = targetValue / 50;
    const timer = setInterval(() => {
        current += increment;
        if (current >= targetValue) {
            clearInterval(timer);
            current = targetValue;
        }
        element.textContent = Math.floor(current);
    }, 20);
}

// Load all document requests
async function loadAllRequests() {
    try {
        const { data, error } = await supabase
            .from('document_requests')
            .select(`
                *,
                students (
                    full_name,
                    student_id
                )
            `)
            .order('date_requested', { ascending: false });

        if (error) throw error;

        allRequests = data || [];
        displayAllRequests(allRequests);

    } catch (error) {
        console.error('Error loading requests:', error);
        showToast('Error loading requests', 'error');
    }
}

// Display all requests in admin table
// Display all requests in admin table
// Display all requests in admin table
function displayAllRequests(requestsToDisplay) {
    const tableBody = document.getElementById('adminRequestsTableBody');
    
    if (!tableBody) return;

    if (requestsToDisplay.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" class="no-requests">No document requests found</td></tr>';
        return;
    }

    tableBody.innerHTML = requestsToDisplay.map(request => `
        <tr>
            <td>${request.students.full_name}</td>
            <td>${request.students.student_id}</td>
            <td>${request.document_type}</td>
            <td>${request.purpose || '-'}</td>
            <td>${formatDate(request.date_requested)}</td>
            <td>
                <select class="status-select" onchange="updateRequestStatus('${request.id}', this.value)" 
                        style="background: ${getStatusColor(request.status)}; color: white; border: none; padding: 4px 8px; border-radius: 4px;">
                    <option value="Pending" ${request.status === 'Pending' ? 'selected' : ''}>Pending</option>
                    <option value="Processing" ${request.status === 'Processing' ? 'selected' : ''}>Processing</option>
                    <option value="Ready" ${request.status === 'Ready' ? 'selected' : ''}>Ready for Pickup</option>
                    <option value="Released" ${request.status === 'Released' ? 'selected' : ''}>Released</option>
                </select>
            </td>
            <td>
                <button class="btn btn-primary btn-sm" onclick="printRequest('${request.id}')">Print</button>
                <button class="btn btn-danger btn-sm" onclick="deleteRequest('${request.id}')">Delete</button>
            </td>
        </tr>
    `).join('');
}

// Print request function
async function printRequest(requestId) {
    try {
        // Get request details
        const { data: request, error } = await supabase
            .from('document_requests')
            .select(`
                *,
                students (
                    full_name,
                    student_id,
                    course,
                    year_level
                )
            `)
            .eq('id', requestId)
            .single();

        if (error) throw error;

        // Create print window
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Document Request - ${request.students.full_name}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 10px; }
                    .details { margin: 20px 0; }
                    .detail-row { margin: 10px 0; }
                    .label { font-weight: bold; display: inline-block; width: 150px; }
                    .footer { margin-top: 50px; text-align: right; border-top: 1px solid #333; padding-top: 10px; }
                    @media print {
                        body { margin: 0; }
                        .no-print { display: none; }
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>REGISTRAR'S OFFICE</h1>
                    <h2>Document Request Receipt</h2>
                </div>
                
                <div class="details">
                    <div class="detail-row">
                        <span class="label">Request ID:</span>
                        <span>${request.id}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Student Name:</span>
                        <span>${request.students.full_name}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Student ID:</span>
                        <span>${request.students.student_id}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Course & Year:</span>
                        <span>${request.students.course} - ${request.students.year_level}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Document Type:</span>
                        <span>${request.document_type}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Purpose:</span>
                        <span>${request.purpose || 'Not specified'}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Date Requested:</span>
                        <span>${formatDate(request.date_requested)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Status:</span>
                        <span style="font-weight: bold; color: ${getStatusColor(request.status)}">${request.status}</span>
                    </div>
                </div>
                
                <div class="footer">
                    <p>Generated on: ${new Date().toLocaleDateString()}</p>
                    <p>Registrar Request Management System</p>
                </div>
                
                <div class="no-print" style="margin-top: 20px; text-align: center;">
                    <button onclick="window.print()" style="padding: 10px 20px; background: #007bff; color: white; border: none; border-radius: 5px; cursor: pointer;">
                        Print Receipt
                    </button>
                    <button onclick="window.close()" style="padding: 10px 20px; background: #6c757d; color: white; border: none; border-radius: 5px; cursor: pointer; margin-left: 10px;">
                        Close
                    </button>
                </div>
            </body>
            </html>
        `);
        
        printWindow.document.close();
        
        // Log the print action
        await logAdminAction(`Printed receipt for request ${requestId}`);
        
    } catch (error) {
        console.error('Error printing request:', error);
        showToast('Error generating print receipt', 'error');
    }
}

function getStatusColor(status) {
    const colors = {
        'Pending': '#f59e0b',
        'Processing': '#3b82f6',
        'Ready': '#10b981',
        'Released': '#6b7280'
    };
    return colors[status] || '#6b7280';
}

// Update request status
async function updateRequestStatus(requestId, newStatus) {
    try {
        const { error } = await supabase
            .from('document_requests')
            .update({ 
                status: newStatus,
                updated_at: new Date().toISOString()
            })
            .eq('id', requestId);

        if (error) throw error;

        showToast('Request status updated successfully!');
        await logAdminAction(`Updated request ${requestId} to ${newStatus}`);
        
        // Reload stats to update counters
        await loadStats();

    } catch (error) {
        console.error('Error updating request status:', error);
        showToast('Error updating request status', 'error');
    }
}

// Delete request
async function deleteRequest(requestId) {
    const request = allRequests.find(r => r.id === requestId);
    if (!request) return;

    // Populate the delete modal
    document.getElementById('adminDeleteRequestDetails').innerHTML = `
        <p><strong>Student:</strong> ${request.students.full_name}</p>
        <p><strong>Student ID:</strong> ${request.students.student_id}</p>
        <p><strong>Document Type:</strong> ${request.document_type}</p>
        <p><strong>Purpose:</strong> ${request.purpose || 'Not specified'}</p>
        <p><strong>Date Requested:</strong> ${formatDate(request.date_requested)}</p>
        <p><strong>Current Status:</strong> <span class="status-badge status-${request.status.toLowerCase()}">${request.status}</span></p>
    `;

    // Set up the confirm delete button
    const confirmBtn = document.getElementById('confirmAdminDelete');
    confirmBtn.onclick = () => confirmAdminDelete(requestId);

    // Show the modal
    showAdminModal('adminDeleteModal');
}
// Confirm delete request
async function confirmAdminDelete(requestId) {
    try {
        const { error } = await supabase
            .from('document_requests')
            .delete()
            .eq('id', requestId);

        if (error) throw error;

        showToast('Request deleted successfully!');
        hideAdminModal('adminDeleteModal');
        await loadAllRequests();
        await loadStats(); // Refresh stats too
        await logAdminAction(`Deleted request ${requestId}`);

    } catch (error) {
        console.error('Error deleting request:', error);
        showToast('Error deleting request', 'error');
    }
}
// Admin modal management functions
function showAdminModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden'; // Prevent background scrolling
    }
}

function hideAdminModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = ''; // Restore scrolling
    }
}
// Setup admin modal close handlers
function setupAdminModalHandlers() {
    // Close modals when clicking the X
    document.querySelectorAll('#adminDeleteModal .close-modal').forEach(closeBtn => {
        closeBtn.addEventListener('click', function() {
            hideAdminModal('adminDeleteModal');
        });
    });

    // Close modals when clicking outside
    document.getElementById('adminDeleteModal')?.addEventListener('click', function(e) {
        if (e.target === this) {
            hideAdminModal('adminDeleteModal');
        }
    });

    // Cancel button
    document.getElementById('cancelAdminDelete')?.addEventListener('click', function() {
        hideAdminModal('adminDeleteModal');
    });

    // Add keyboard support (ESC key to close modals)
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            const modals = document.querySelectorAll('.modal');
            modals.forEach(modal => {
                if (modal.style.display === 'block') {
                    hideAdminModal(modal.id);
                }
            });
        }
    });
}
// Load and manage school status
async function loadSchoolStatus() {
    try {
        const { data: status, error } = await supabase
            .from('school_status')
            .select('*')
            .order('updated_at', { ascending: false })
            .limit(1)
            .single();

        // If no school status exists, create one
        if (error && error.code === 'PGRST116') {
            console.log('No school status found, creating default...');
            await createDefaultSchoolStatus();
            // Try loading again
            await loadSchoolStatus();
            return;
        }

        if (error) throw error;

        schoolStatus = status;
        updateSchoolStatusDisplay();

    } catch (error) {
        console.error('Error loading school status:', error);
        // Try to create default status on error
        await createDefaultSchoolStatus();
    }
}

// Create default school status
async function createDefaultSchoolStatus() {
    try {
        const session = await checkAuth();
        if (!session) return;

        const { data: status, error } = await supabase
            .from('school_status')
            .insert([{
                status: 'Open',
                message: 'Regular school hours: 8:00 AM - 5:00 PM',
                updated_by: session.user.id
            }])
            .select()
            .single();

        if (error) throw error;

        console.log('Default school status created');
        schoolStatus = status;
        updateSchoolStatusDisplay();
        return status;

    } catch (error) {
        console.error('Error creating default school status:', error);
        // Fallback: create a local status object
        schoolStatus = {
            status: 'Open',
            message: 'Regular school hours',
            updated_at: new Date().toISOString()
        };
        updateSchoolStatusDisplay();
        return schoolStatus;
    }
}

// Update school status display
function updateSchoolStatusDisplay() {
    const currentStatusElement = document.getElementById('currentStatus');
    const statusMessageInput = document.getElementById('statusMessage');

    if (!currentStatusElement) return;

    if (schoolStatus) {
        const statusClass = schoolStatus.status === 'Open' ? 'status-open' : 'status-closed';
        currentStatusElement.innerHTML = `
            <strong>Current Status:</strong> 
            <span class="${statusClass}">${schoolStatus.status}</span><br>
            <strong>Message:</strong> ${schoolStatus.message || 'No message set'}<br>
            <small>Last updated: ${schoolStatus.updated_at ? formatDate(schoolStatus.updated_at) : 'Never'}</small>
        `;
    } else {
        currentStatusElement.innerHTML = `
            <strong>Current Status:</strong> 
            <span class="status-open">Open</span><br>
            <strong>Message:</strong> Regular school hours<br>
            <small>Last updated: Never</small>
        `;
    }

    if (statusMessageInput && schoolStatus && schoolStatus.message) {
        statusMessageInput.value = schoolStatus.message;
    } else if (statusMessageInput) {
        statusMessageInput.value = '';
    }
}


// Update school status
async function updateSchoolStatus(status, message) {
    try {
        const session = await checkAuth();
        if (!session) {
            showToast('Please login again', 'error');
            return;
        }

        console.log('Updating school status to:', status, message);

        const { data, error } = await supabase
            .from('school_status')
            .insert([{
                status: status,
                message: message,
                updated_by: session.user.id
            }])
            .select();

        if (error) {
            console.error('Error updating school status:', error);
            throw error;
        }

        showToast(`School status updated to: ${status}`);
        await logAdminAction(`Updated school status to ${status}: ${message}`);
        
        // Reload the status to get the updated data
        await loadSchoolStatus();

    } catch (error) {
        console.error('Error updating school status:', error);
        showToast('Error updating school status: ' + error.message, 'error');
    }
}

// Log admin actions
async function logAdminAction(action) {
    try {
        const session = await checkAuth();
        if (!session) return;

        const { error } = await supabase
            .from('audit_logs')
            .insert([{
                admin_id: session.user.id,
                action: action
            }]);

        if (error) console.error('Error logging action:', error);

    } catch (error) {
        console.error('Error logging admin action:', error);
    }
}

// Export data to CSV
async function exportData() {
    try {
        const { data: requests, error } = await supabase
            .from('document_requests')
            .select(`
                *,
                students (
                    full_name,
                    student_id,
                    course,
                    year_level
                )
            `)
            .order('date_requested', { ascending: false });

        if (error) throw error;

        const exportData = requests.map(request => ({
            'Student Name': request.students.full_name,
            'Student ID': request.students.student_id,
            'Course': request.students.course,
            'Year Level': request.students.year_level,
            'Document Type': request.document_type,
            'Purpose': request.purpose || '',
            'Status': request.status,
            'Date Requested': request.date_requested,
            'Last Updated': request.updated_at
        }));

        exportToCSV(exportData, 'registrar_requests');

    } catch (error) {
        console.error('Error exporting data:', error);
        showToast('Error exporting data', 'error');
    }
}

// Set up real-time updates
function setupRealtimeUpdates() {
    const channel = supabase
        .channel('admin_dashboard_updates')
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'document_requests'
            },
            async (payload) => {
                console.log('Real-time admin update:', payload);
                await loadAllRequests();
                await loadStats();
            }
        )
        .subscribe();

    return channel;
}

// Set up event listeners
// Set up event listeners
// Set up event listeners
function setupEventListeners() {
    // Export button
    const exportBtn = document.getElementById('exportBtn');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportData);
    }

    // School status buttons
    const statusOpenBtn = document.getElementById('statusOpen');
    const statusClosedBtn = document.getElementById('statusClosed');
    const updateStatusBtn = document.getElementById('updateStatusBtn');

    if (statusOpenBtn) {
        statusOpenBtn.addEventListener('click', () => {
            const message = document.getElementById('statusMessage').value || 'Regular school hours';
            updateSchoolStatus('Open', message);
        });
    }

    if (statusClosedBtn) {
        statusClosedBtn.addEventListener('click', () => {
            const message = document.getElementById('statusMessage').value || 'School is closed';
            updateSchoolStatus('Closed', message);
        });
    }

    if (updateStatusBtn) {
        updateStatusBtn.addEventListener('click', () => {
            const message = document.getElementById('statusMessage').value;
            if (schoolStatus) {
                updateSchoolStatus(schoolStatus.status, message);
            } else {
                updateSchoolStatus('Open', message);
            }
        });
    }

    // Search and filter
    const adminSearch = document.getElementById('adminSearch');
    const adminStatusFilter = document.getElementById('adminStatusFilter');

    if (adminSearch) {
        adminSearch.addEventListener('input', filterAdminRequests);
    }

    if (adminStatusFilter) {
        adminStatusFilter.addEventListener('change', filterAdminRequests);
    }

    // Setup modal handlers
    setupAdminModalHandlers();
}

// Filter admin requests
function filterAdminRequests() {
    const searchTerm = document.getElementById('adminSearch').value.toLowerCase();
    const statusFilter = document.getElementById('adminStatusFilter').value;

    let filtered = allRequests;

    if (searchTerm) {
        filtered = filtered.filter(request => 
            request.students.full_name.toLowerCase().includes(searchTerm) ||
            request.students.student_id.toLowerCase().includes(searchTerm) ||
            request.document_type.toLowerCase().includes(searchTerm)
        );
    }

    if (statusFilter) {
        filtered = filtered.filter(request => request.status === statusFilter);
    }

    displayAllRequests(filtered);
}

// Initialize admin dashboard
document.addEventListener('DOMContentLoaded', async function() {
    await loadAdminDashboard();
});

// Set up real-time updates for school status
function setupSchoolStatusUpdates() {
    const channel = supabase
        .channel('school_status_updates')
        .on(
            'postgres_changes',
            {
                event: 'INSERT',
                schema: 'public',
                table: 'school_status'
            },
            async (payload) => {
                console.log('School status updated:', payload);
                await loadSchoolStatus();
                showToast('School status updated in real-time', 'success');
            }
        )
        .subscribe();

    return channel;
}

// Update the loadAdminDashboard function to include school status updates
async function loadAdminDashboard() {
    if (!await protectAdminRoute()) return;

    try {
        await Promise.all([
            loadStats(),
            loadAllRequests(),
            loadSchoolStatus()
        ]);

        setupRealtimeUpdates();
        setupSchoolStatusUpdates(); // Add this line
        setupEventListeners();

    } catch (error) {
        console.error('Error loading admin dashboard:', error);
        showToast('Error loading dashboard data', 'error');
    }
}