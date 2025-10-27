// Supabase configuration
const SUPABASE_URL = 'https://ijotlilmrnzqyxxqboit.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlqb3RsaWxtcm56cXl4eHFib2l0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjExMzAyNTcsImV4cCI6MjA3NjcwNjI1N30.luua-JifdsytBS8mSLsdObO4d_W5mSxP-L5aC95F9d4';

// Initialize Supabase
let supabase;

try {
    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.log('Supabase initialized successfully');
} catch (error) {
    console.error('Error initializing Supabase:', error);
}