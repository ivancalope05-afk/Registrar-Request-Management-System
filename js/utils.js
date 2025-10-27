// Utility functions

// Theme management
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeToggle(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeToggle(newTheme);
}

function updateThemeToggle(theme) {
    const toggleBtn = document.getElementById('themeToggle');
    if (toggleBtn) {
        if (theme === 'light') {
            // Light mode SVG (sun)
            toggleBtn.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24">
                    <g fill="none">
                        <circle cx="12" cy="12" r="4" fill="currentColor" opacity=".16"/>
                        <circle cx="12" cy="12" r="4" stroke="currentColor" stroke-linejoin="round" stroke-width="2"/>
                        <path stroke="currentColor" stroke-linecap="round" stroke-width="2" 
                              d="M20 12h1M3 12h1m8 8v1m0-18v1m5.657 13.657l.707.707M5.636 5.636l.707.707m0 11.314l-.707.707M18.364 5.636l-.707.707"/>
                    </g>
                </svg>
            `;
            toggleBtn.title = 'Switch to dark mode';
        } else {
            // Dark mode SVG (moon/stars)
            toggleBtn.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 25 24">
                    <path fill="currentColor" 
                          d="m16.07 3.344l-1.428.781l1.428.781l.781 1.428l.781-1.428l1.428-.781l-1.428-.781l-.78-1.428zM2.226 12c0-5.523 4.477-10 10-10h1.734l-.868 1.5c-.579 1-.866 2.189-.866 3.5a7 7 0 0 0 8.348 6.87l1.682-.327l-.543 1.626A10 10 0 0 1 12.227 22c-5.523 0-10-4.477-10-10m18.5-5.584l.914 1.67L23.31 9l-1.67.914l-.914 1.67l-.913-1.67L18.143 9l1.67-.914z"/>
                </svg>
            `;
            toggleBtn.title = 'Switch to light mode';
        }
    }
}

// Toast notifications
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    setTimeout(() => toast.classList.add('show'), 100);
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Mobile navigation
function initMobileNav() {
    const hamburger = document.getElementById('hamburger');
    const navMenu = document.getElementById('navMenu');
    
    if (hamburger && navMenu) {
        hamburger.addEventListener('click', () => {
            hamburger.classList.toggle('active');
            navMenu.classList.toggle('active');
        });
    }
}

// Format date
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Export to CSV
function exportToCSV(data, filename) {
    if (!data || data.length === 0) {
        showToast('No data to export', 'warning');
        return;
    }

    const headers = Object.keys(data[0]);
    const csvContent = [
        headers.join(','),
        ...data.map(row => headers.map(header => {
            const value = row[header];
            return typeof value === 'string' && value.includes(',') ? `"${value}"` : value;
        }).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
    
    showToast('Data exported successfully');
}

// Initialize utilities when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initTheme();
    initMobileNav();
    
    // Theme toggle event
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }
});

// Update navigation based on auth state
// Update navigation based on auth state
async function updateNavigation() {
    const authLinks = document.getElementById('authLinks');
    if (!authLinks) return;

    // Show loading state
    authLinks.innerHTML = '<div class="nav-loading"></div>';

    const { data: { session } } = await supabase.auth.getSession();
    const currentPath = window.location.pathname;

    if (session) {
        // Check if user is admin or student
        const { data: admin } = await supabase
            .from('admins')
            .select('id')
            .eq('id', session.user.id)
            .single();

        if (admin) {
            // User is admin - shorter labels
            authLinks.innerHTML = `
                <a href="admin-dashboard.html" class="nav-link ${currentPath.includes('admin-dashboard') ? 'active' : ''}">Admin</a>
                <button id="logoutBtn" class="btn btn-outline">Logout</button>
            `;
        } else {
            // User is student - shorter label
            authLinks.innerHTML = `
                <a href="student/dashboard.html" class="nav-link ${currentPath.includes('dashboard') ? 'active' : ''}">Dashboard</a>
                <button id="logoutBtn" class="btn btn-outline">Logout</button>
            `;
        }

        // Add logout event listener
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                await supabase.auth.signOut();
                window.location.href = 'index.html';
            });
        }
    } else {
        // User not logged in - shorter labels
        authLinks.innerHTML = `
            <a href="student/login.html" class="nav-link ${currentPath.includes('login') ? 'active' : ''}">Login</a>
            <a href="student/signup.html" class="nav-link ${currentPath.includes('signup') ? 'active' : ''}">Signup</a>
        `;
    }
}

// Call this function in all pages
document.addEventListener('DOMContentLoaded', function() {
    updateNavigation();
});

// Refresh school status when navigating to homepage
function setupHomepageStatusRefresh() {
    if (window.location.pathname === '/' || window.location.pathname.includes('index.html')) {
        // Refresh school status after a short delay to ensure Supabase is initialized
        setTimeout(() => {
            if (window.loadSchoolStatus) {
                window.loadSchoolStatus();
            }
        }, 1000);
    }
}

// Call this in your DOMContentLoaded event
document.addEventListener('DOMContentLoaded', function() {
    setupHomepageStatusRefresh();
});