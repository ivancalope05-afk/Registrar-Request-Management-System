// Authentication functions

// Check if user is authenticated
async function checkAuth() {
    const { data: { session } } = await supabase.auth.getSession();
    return session;
}

// Check if user is admin
async function isAdmin() {
    const session = await checkAuth();
    if (!session) return false;
    
    const { data: admin } = await supabase
        .from('admins')
        .select('id')
        .eq('id', session.user.id)
        .single();
    
    return !!admin;
}

// Student signup - Simple email/password registration
async function handleStudentSignup(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const data = Object.fromEntries(formData);
    
    try {
        console.log('Starting student signup...');

        // Create auth user
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email: data.email,
            password: data.password,
            options: {
                data: {
                    full_name: data.fullName,
                    student_id: data.studentId,
                    role: 'student'
                }
            }
        });

        if (authError) throw authError;

        // Create student record in database
        const { error: studentError } = await supabase
            .from('students')
            .insert([{
                id: authData.user.id,
                full_name: data.fullName,
                student_id: data.studentId,
                email: data.email,
                course: data.course,
                year_level: data.yearLevel,
                role: 'student'
            }]);

        if (studentError) {
            // If student record fails, delete the auth user
            await supabase.auth.signOut();
            throw studentError;
        }

        showToast('Account created successfully! You can now login.');
        setTimeout(() => {
            window.location.href = 'login.html';
        }, 2000);

    } catch (error) {
        console.error('Signup error:', error);
        showToast(error.message, 'error');
    }
}

// Student login
async function handleStudentLogin(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const email = formData.get('email');
    const password = formData.get('password');
    
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) throw error;

        showToast('Login successful!');
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1000);

    } catch (error) {
        console.error('Login error:', error);
        showToast('Invalid email or password', 'error');
    }
}

// Admin login (for hidden admin access)
async function handleAdminLogin(email, password) {
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) throw error;

        // Verify admin role
        const isAdminUser = await isAdmin();
        if (!isAdminUser) {
            await supabase.auth.signOut();
            throw new Error('Access denied. Admin privileges required.');
        }

        return data;

    } catch (error) {
        throw error;
    }
}

// Logout
async function handleLogout() {
    try {
        await supabase.auth.signOut();
        showToast('Logged out successfully');
        setTimeout(() => {
            window.location.href = '../index.html';
        }, 1000);
    } catch (error) {
        console.error('Logout error:', error);
        showToast('Logout failed', 'error');
    }
}

// Protect admin routes
async function protectAdminRoute() {
    const session = await checkAuth();
    const admin = await isAdmin();
    
    if (!session || !admin) {
        window.location.href = '../index.html';
        return false;
    }
    
    return true;
}

// Protect student routes
async function protectStudentRoute() {
    const session = await checkAuth();
    
    if (!session) {
        window.location.href = 'login.html';
        return false;
    }
    
    return true;
}

// Check if Supabase is initialized
function checkSupabase() {
    if (!supabase) {
        console.error('Supabase not initialized');
        showToast('System error: Please refresh the page', 'error');
        return false;
    }
    return true;
}

// Initialize auth events
document.addEventListener('DOMContentLoaded', function() {
    // Student signup form
    const signupForm = document.getElementById('signupForm');
    if (signupForm) {
        signupForm.addEventListener('submit', handleStudentSignup);
    }

    // Student login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleStudentLogin);
    }

    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
});