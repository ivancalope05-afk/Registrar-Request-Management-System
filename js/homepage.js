// Homepage functionality

// Fetch and display school status
// Enhanced school status loading with last updated
// Fetch and display school status with better error handling
async function loadSchoolStatus() {
    try {
        console.log('Loading school status for homepage...');
        
        const { data: status, error } = await supabase
            .from('school_status')
            .select('*')
            .order('updated_at', { ascending: false })
            .limit(1)
            .single();

        const statusElement = document.getElementById('schoolStatus');
        const lastUpdatedElement = document.getElementById('statusLastUpdated');
        
        if (!statusElement) {
            console.log('School status element not found');
            return;
        }

        // Handle case where no school status exists
        if (error && error.code === 'PGRST116') {
            console.log('No school status records found in database');
            statusElement.innerHTML = `
                <span class="status-open">🟢 Open - Regular Hours</span>
                <br>
                <small>Default status - Please update in admin dashboard</small>
            `;
            if (lastUpdatedElement) {
                lastUpdatedElement.textContent = 'Status not configured';
            }
            return;
        }

        if (error) {
            console.log('Error loading school status:', error);
            statusElement.innerHTML = '<span class="status-open">🟢 Open - Regular Hours</span>';
            if (lastUpdatedElement) {
                lastUpdatedElement.textContent = 'Error loading status';
            }
            return;
        }

        if (!status) {
            console.log('No school status found');
            statusElement.innerHTML = '<span class="status-open">🟢 Open - Regular Hours</span>';
            return;
        }

        console.log('School status loaded:', status);
        
        // Format the last updated time
        const lastUpdated = status.updated_at ? 
            new Date(status.updated_at).toLocaleString() : 
            'Unknown';
        
        if (lastUpdatedElement) {
            lastUpdatedElement.textContent = `Last updated: ${lastUpdated}`;
        }
        
        if (status.status === 'Open') {
            statusElement.innerHTML = `
                <span class="status-open">🟢 ${status.status}</span>
                <br>
                <small>${status.message || 'Regular hours'}</small>
            `;
        } else {
            statusElement.innerHTML = `
                <span class="status-closed">🔴 ${status.status}</span>
                <br>
                <small>${status.message || 'Closed'}</small>
            `;
        }

    } catch (error) {
        console.error('Error loading school status:', error);
        const statusElement = document.getElementById('schoolStatus');
        const lastUpdatedElement = document.getElementById('statusLastUpdated');
        
        if (statusElement) {
            statusElement.innerHTML = '<span class="status-open">🟢 Open - Regular Hours</span>';
        }
        if (lastUpdatedElement) {
            lastUpdatedElement.textContent = 'Error loading status';
        }
    }
}

// Set up real-time updates for school status on homepage
function setupHomepageRealtimeUpdates() {
    try {
        const channel = supabase
            .channel('homepage_school_status')
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'school_status'
                },
                async (payload) => {
                    console.log('Homepage: School status updated', payload);
                    await loadSchoolStatus();
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'school_status'
                },
                async (payload) => {
                    console.log('Homepage: School status updated', payload);
                    await loadSchoolStatus();
                }
            )
            .subscribe((status) => {
                console.log('Homepage real-time subscription status:', status);
            });

        return channel;
    } catch (error) {
        console.error('Error setting up homepage real-time updates:', error);
    }
}

// Initialize homepage
document.addEventListener('DOMContentLoaded', function() {
    console.log('Homepage initialized');
    loadSchoolStatus();
    setupHomepageRealtimeUpdates();
});

// Debug function to test school status
async function debugHomepageStatus() {
    console.log('=== HOMEPAGE SCHOOL STATUS DEBUG ===');
    
    // Test Supabase connection
    console.log('Supabase initialized:', !!supabase);
    
    // Test school_status table access
    const { data: status, error } = await supabase
        .from('school_status')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(1)
        .single();

    console.log('School status query result:', status);
    console.log('School status query error:', error);
    
    // Test if we can see all records
    const { data: allStatus, error: allError } = await supabase
        .from('school_status')
        .select('*')
        .order('updated_at', { ascending: false });

    console.log('All school status records:', allStatus);
    console.log('All records error:', allError);
    
    return { status, error, allStatus };
}

// Make it available globally for testing
window.debugHomepageStatus = debugHomepageStatus;