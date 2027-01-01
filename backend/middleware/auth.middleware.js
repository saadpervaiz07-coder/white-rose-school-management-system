
// backend/middleware/auth.middleware.js

const supabase = require("../config/supabase");

const VALID_ROLES = ["admin", "teacher", "student"];

// Verify the user's Supabase access token
async function authenticateToken(req, res, next) {
    try {
        // 1. Read the Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is required."
            });
        }

        const token = authHeader.substring(7).trim();

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is required."
            });
        }

        // 2. Verify the token with Supabase Auth
        const { data: authData, error: authError } =
            await supabase.auth.getUser(token);

        if (authError || !authData.user) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired authentication token."
            });
        }

        // 3. Retrieve the corresponding application profile
        const { data: profile, error: profileError } =
            await supabase
                .from("profiles")
                .select("id, full_name, email, role")
                .eq("id", authData.user.id)
                .maybeSingle();

        if (profileError) {
            console.error(
                "Authentication profile lookup error:",
                profileError.message
            );

            return res.status(500).json({
                success: false,
                message: "Unable to verify user profile."
            });
        }

        // 4. Validate the profile and application role
        if (
            !profile ||
            profile.id !== authData.user.id ||
            !profile.email ||
            !authData.user.email ||
            profile.email.toLowerCase() !== authData.user.email.toLowerCase() ||
            !VALID_ROLES.includes(profile.role)
        ) {
            return res.status(403).json({
                success: false,
                message: "User profile is not authorized."
            });
        }

        // Verify teacher employment status on every protected request.
        if (profile.role === "teacher") {
            const { data: teacher, error: teacherError } = await supabase
                .from("teachers")
                .select("status")
                .eq("profile_id", profile.id)
                .maybeSingle();
        
            if (teacherError) {
                console.error("Teacher status lookup error:", teacherError.message);
            
                return res.status(500).json({
                    success: false,
                    message: "Unable to verify teacher account status."
                });
            }
        
            if (!teacher || teacher.status !== "active") {
                return res.status(403).json({
                    success: false,
                    message: "Your teacher account is inactive. Please contact the administrator."
                });
            }
        }
        
        // 5. Attach verified user information to the request
        req.user = {
            id: profile.id,
            full_name: profile.full_name,
            email: profile.email,
            role: profile.role
        };

        next();

    } catch (error) {
        console.error(
            "Authentication middleware error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "An authentication error occurred."
        });
    }
}

// Restrict access to specified application roles
function authorizeRoles(...allowedRoles) {
    // 1. Validate role configuration
    const validConfiguration =
        allowedRoles.length > 0 &&
        allowedRoles.every(role => VALID_ROLES.includes(role));

    if (!validConfiguration) {
        throw new Error(
            "authorizeRoles requires valid roles: admin, teacher, student."
        );
    }

    // 2. Check the authenticated user's role
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication is required."
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission to access this resource."
            });
        }

        next();
    };
}

module.exports = {
    authenticateToken,
    authorizeRoles
};

