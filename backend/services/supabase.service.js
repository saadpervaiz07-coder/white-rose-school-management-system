
// backend/services/supabase.service.js

const supabase = require("../config/supabase");

// Test the connection with the Supabase database
async function checkSupabaseConnection() {
    const { data, error } = await supabase
        .from("academic_years")
        .select("id")
        .limit(1);

    if (error) {
        throw new Error(`Supabase connection failed: ${error.message}`);
    }

    return {
        connected: true,
        message: "Supabase database connection successful."
    };
}

module.exports = {
    checkSupabaseConnection
};

