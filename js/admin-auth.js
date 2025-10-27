// Admin authentication helper
async function checkAdminAccess(userId) {
    try {
        // Method 1: Try with single()
        const { data: admin, error } = await supabase
            .from('admins')
            .select('*')
            .eq('id', userId)
            .single();

        if (!error && admin) {
            return admin;
        }

        // Method 2: If single() fails, try without single()
        console.log('Single() failed, trying without single...');
        const { data: adminList, error: listError } = await supabase
            .from('admins')
            .select('*')
            .eq('id', userId);

        if (!listError && adminList && adminList.length > 0) {
            return adminList[0];
        }

        // Method 3: Last resort - check by email
        const { data: user } = await supabase.auth.getUser();
        if (user?.user?.email) {
            const { data: adminByEmail } = await supabase
                .from('admins')
                .select('*')
                .eq('email', user.user.email)
                .maybeSingle();

            if (adminByEmail) {
                return adminByEmail;
            }
        }

        return null;

    } catch (error) {
        console.error('Admin check error:', error);
        return null;
    }
}