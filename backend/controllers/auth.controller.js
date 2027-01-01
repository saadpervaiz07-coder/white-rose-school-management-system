
// backend/controllers/auth.controller.js

const { createClient } = require("@supabase/supabase-js");
const supabase = require("../config/supabase");

const ALLOWED_ROLES = ["admin", "teacher", "student"];
const ALLOWED_GENDERS = ["male", "female", "other"];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// --------------------------------------------------
// SHARED HELPERS
// --------------------------------------------------

function sendError(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

function isPlainObject(value) {
    return (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
    );
}

function normalizeOptionalString(value, field, maxLength) {
    if (value === undefined || value === null || value === "") {
        return { valid: true, value: null };
    }

    if (typeof value !== "string") {
        return {
            valid: false,
            message: `${field} must be text.`
        };
    }

    const normalized = value.trim();

    if (normalized.length > maxLength) {
        return {
            valid: false,
            message: `${field} must not exceed ${maxLength} characters.`
        };
    }

    return {
        valid: true,
        value: normalized || null
    };
}

function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

function validateOptionalDate(value, field) {
    if (value === undefined || value === null || value === "") {
        return { valid: true, value: null };
    }

    if (!isValidDate(value)) {
        return {
            valid: false,
            message: `${field} must be a valid date in YYYY-MM-DD format.`
        };
    }

    return { valid: true, value };
}

function validateAccountInput(body) {
    if (!isPlainObject(body)) {
        return {
            valid: false,
            message: "A valid request body is required."
        };
    }

    const { full_name, email, password } = body;

    if (
        typeof full_name !== "string" ||
        !full_name.trim() ||
        full_name.trim().length > 150
    ) {
        return {
            valid: false,
            message: "Full name is required and must not exceed 150 characters."
        };
    }

    if (
        typeof email !== "string" ||
        !email.trim() ||
        email.trim().length > 254
    ) {
        return {
            valid: false,
            message: "A valid email address is required."
        };
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!EMAIL_REGEX.test(normalizedEmail)) {
        return {
            valid: false,
            message: "Please provide a valid email address."
        };
    }

    if (typeof password !== "string" || password.length < 8) {
        return {
            valid: false,
            message: "Password must contain at least 8 characters."
        };
    }

    return {
        valid: true,
        data: {
            full_name: full_name.trim(),
            email: normalizedEmail,
            password
        }
    };
}

function getDatabaseErrorStatus(error) {
    if (error?.code === "23505") return 409;
    if (error?.code === "23503" || error?.code === "23514") return 400;
    return 500;
}

// --------------------------------------------------
// ACCOUNT CLEANUP
// --------------------------------------------------

async function cleanupCreatedAccount(userId, relatedTable = null) {
    if (!userId) return;

    // Delete the related teacher/student row first, if one exists.
    if (relatedTable === "teachers" || relatedTable === "students") {
        const { error } = await supabase
            .from(relatedTable)
            .delete()
            .eq("profile_id", userId);

        if (error) {
            console.error(
                `Cleanup error (${relatedTable}):`,
                error.message
            );
        }
    }

    // Delete application profile.
    const { error: profileError } = await supabase
        .from("profiles")
        .delete()
        .eq("id", userId);

    if (profileError) {
        console.error("Profile cleanup error:", profileError.message);
    }

    // Delete Supabase Auth user.
    const { error: authError } =
        await supabase.auth.admin.deleteUser(userId);

    if (authError) {
        console.error("Auth cleanup error:", authError.message);
    }
}

// --------------------------------------------------
// CREATE AUTH USER + APPLICATION PROFILE
// --------------------------------------------------

async function createAuthProfile({ full_name, email, password, role }) {
    const { data, error } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true
    });

    if (error || !data?.user?.id) {
        console.error("Supabase Auth account creation error:", error?.message);

        const duplicate =
            error?.code === "email_exists" ||
            /already registered|already exists|user already/i.test(
                error?.message || ""
            );

        const creationError = new Error(
            duplicate
                ? "An account with this email address already exists."
                : "Unable to create the authentication account."
        );

        creationError.status = duplicate ? 409 : 400;
        throw creationError;
    }

    const userId = data.user.id;

    const { error: profileError } = await supabase
        .from("profiles")
        .insert({
            id: userId,
            full_name,
            email,
            role
        });

    if (profileError) {
        console.error("Profile creation error:", profileError.message);
        await cleanupCreatedAccount(userId);

        const creationError = new Error(
            profileError.code === "23505"
                ? "An account with these details already exists."
                : "Unable to create the application profile."
        );

        creationError.status =
            profileError.code === "23505" ? 409 : 500;

        throw creationError;
    }

    return userId;
}

// --------------------------------------------------
// LOGIN
// --------------------------------------------------

async function login(req, res) {
    try {
        if (!isPlainObject(req.body)) {
            return sendError(res, 400, "A valid request body is required.");
        }

        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return sendError(
                res,
                400,
                "Email and password are required."
            );
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!EMAIL_REGEX.test(normalizedEmail)) {
            return sendError(
                res,
                400,
                "Please provide a valid email address."
            );
        }

        const authClient = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_ANON_KEY,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false,
                    detectSessionInUrl: false
                }
            }
        );

        const { data: authData, error: authError } =
            await authClient.auth.signInWithPassword({
                email: normalizedEmail,
                password
            });

        if (authError || !authData?.user || !authData?.session) {
            return sendError(res, 401, "Invalid email or password.");
        }

        const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("id, full_name, email, role")
            .eq("id", authData.user.id)
            .maybeSingle();

        if (profileError) {
            console.error("Login profile lookup error:", profileError.message);

            return sendError(
                res,
                500,
                "Unable to retrieve user profile."
            );
        }

        if (
            !profile ||
            profile.id !== authData.user.id ||
            typeof profile.email !== "string" ||
            profile.email.toLowerCase() !== normalizedEmail ||
            !ALLOWED_ROLES.includes(profile.role)
        ) {
            // Do not leave a session active for an unauthorized profile.
            await authClient.auth.signOut();

            return sendError(
                res,
                403,
                "This account is not authorized to access the application."
            );
        }

        // Verify teacher employment status.
        if (profile.role === "teacher") {
            const { data: teacher, error: teacherError } = await supabase
                .from("teachers")
                .select("status")
                .eq("profile_id", profile.id)
                .maybeSingle();
        
            if (teacherError) {
                console.error("Teacher status lookup error:", teacherError.message);
                await authClient.auth.signOut();
            
                return sendError(res, 500, "Unable to verify teacher account status.");
            }
        
            if (!teacher || teacher.status !== "active") {
                await authClient.auth.signOut();
            
                return sendError(
                    res,
                    403,
                    "Your teacher account is inactive. Please contact the administrator."
                );
            }
        }
                
        return res.status(200).json({
            success: true,
            message: "Login successful.",
            session: {
                access_token: authData.session.access_token,
                refresh_token: authData.session.refresh_token,
                token_type: authData.session.token_type,
                expires_in: authData.session.expires_in,
                expires_at: authData.session.expires_at
            },
            user: {
                id: profile.id,
                full_name: profile.full_name,
                email: profile.email,
                role: profile.role
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);
        return sendError(
            res,
            500,
            "An unexpected error occurred during login."
        );
    }
}

// --------------------------------------------------
// LOGOUT
// --------------------------------------------------

async function logout(req, res) {
    try {
        const authHeader = req.headers.authorization;

        if (
            typeof authHeader !== "string" ||
            !authHeader.startsWith("Bearer ")
        ) {
            return sendError(res, 401, "A valid access token is required.");
        }

        const accessToken = authHeader.slice(7).trim();

        if (!accessToken) {
            return sendError(res, 401, "A valid access token is required.");
        }

        const { error } = await supabase.auth.admin.signOut(
            accessToken,
            "local"
        );

        if (error) {
            console.error("Logout error:", error.message);
            return sendError(res, 500, "Unable to complete logout.");
        }

        return res.status(200).json({
            success: true,
            message: "Logout successful."
        });

    } catch (error) {
        console.error("Logout error:", error.message);
        return sendError(
            res,
            500,
            "An unexpected error occurred during logout."
        );
    }
}

// --------------------------------------------------
// CREATE TEACHER (ADMIN ONLY)
// --------------------------------------------------

async function createTeacher(req, res) {
    let userId = null;

    try {
        const validation = validateAccountInput(req.body);

        if (!validation.valid) {
            return sendError(res, 400, validation.message);
        }

        const {
            full_name,
            email,
            password
        } = validation.data;

        const employeeResult = normalizeOptionalString(
            req.body.employee_id,
            "Employee ID",
            50
        );

        if (!employeeResult.valid || !employeeResult.value) {
            return sendError(
                res,
                400,
                employeeResult.message || "Employee ID is required."
            );
        }

        const phoneResult = normalizeOptionalString(
            req.body.phone,
            "Phone",
            30
        );

        const qualificationResult = normalizeOptionalString(
            req.body.qualification,
            "Qualification",
            100
        );

        const joiningDateResult = validateOptionalDate(
            req.body.joining_date,
            "Joining date"
        );

        for (const result of [
            phoneResult,
            qualificationResult,
            joiningDateResult
        ]) {
            if (!result.valid) {
                return sendError(res, 400, result.message);
            }
        }

        const employee_id = employeeResult.value;

        // Check duplicate employee ID before creating an Auth user.
        const { data: existingTeacher, error: lookupError } = await supabase
            .from("teachers")
            .select("id")
            .eq("employee_id", employee_id)
            .maybeSingle();

        if (lookupError) {
            console.error("Employee ID lookup error:", lookupError.message);
            return sendError(res, 500, "Unable to validate employee ID.");
        }

        if (existingTeacher) {
            return sendError(res, 409, "This employee ID is already in use.");
        }

        userId = await createAuthProfile({
            full_name,
            email,
            password,
            role: "teacher"
        });

        const teacherRecord = {
            profile_id: userId,
            employee_id,
            full_name,
            email,
            phone: phoneResult.value,
            qualification: qualificationResult.value,
            joining_date: joiningDateResult.value,
            status: "active"
        };

        const { error: teacherError } = await supabase
            .from("teachers")
            .insert(teacherRecord);

        if (teacherError) {
            console.error("Teacher record creation error:", teacherError.message);
            await cleanupCreatedAccount(userId);
            userId = null;

            const status = getDatabaseErrorStatus(teacherError);

            return sendError(
                res,
                status,
                status === 409
                    ? "This employee ID or account is already in use."
                    : "Unable to create teacher record. Please check the supplied information."
            );
        }

        return res.status(201).json({
            success: true,
            message: "Teacher account created successfully.",
            teacher: {
                id: userId,
                full_name,
                email,
                employee_id,
                role: "teacher"
            }
        });

    } catch (error) {
        console.error("Teacher account creation error:", error.message);

        if (userId) {
            await cleanupCreatedAccount(userId, "teachers");
        }

        return sendError(
            res,
            error.status || 500,
            error.status
                ? error.message
                : "An unexpected error occurred while creating the teacher account."
        );
    }
}

// --------------------------------------------------
// CREATE STUDENT (ADMIN ONLY)
// --------------------------------------------------

async function createStudent(req, res) {
    let userId = null;

    try {
        const validation = validateAccountInput(req.body);

        if (!validation.valid) {
            return sendError(res, 400, validation.message);
        }

        const {
            full_name,
            email,
            password
        } = validation.data;

        const admissionResult = normalizeOptionalString(
            req.body.admission_number,
            "Admission number",
            50
        );

        if (!admissionResult.valid || !admissionResult.value) {
            return sendError(
                res,
                400,
                admissionResult.message || "Admission number is required."
            );
        }

        const classId = req.body.class_id;

        if (
            classId !== undefined &&
            classId !== null &&
            classId !== "" &&
            (typeof classId !== "string" || !UUID_REGEX.test(classId))
        ) {
            return sendError(res, 400, "Please provide a valid class ID.");
        }

        const normalizedClassId = classId || null;

        // A class is optional in the current database schema.
        // If supplied, verify that it exists.
        if (normalizedClassId) {
            const { data: existingClass, error: classError } = await supabase
                .from("classes")
                .select("id")
                .eq("id", normalizedClassId)
                .maybeSingle();

            if (classError) {
                console.error("Class lookup error:", classError.message);
                return sendError(res, 500, "Unable to validate the selected class.");
            }

            if (!existingClass) {
                return sendError(res, 400, "The selected class does not exist.");
            }
        }

        const gender = req.body.gender;

        if (
            gender !== undefined &&
            gender !== null &&
            gender !== "" &&
            !ALLOWED_GENDERS.includes(gender)
        ) {
            return sendError(
                res,
                400,
                "Gender must be male, female or other."
            );
        }

        const dateOfBirthResult = validateOptionalDate(
            req.body.date_of_birth,
            "Date of birth"
        );

        const admissionDateResult = validateOptionalDate(
            req.body.admission_date,
            "Admission date"
        );

        const phoneResult = normalizeOptionalString(
            req.body.phone,
            "Phone",
            30
        );

        const guardianNameResult = normalizeOptionalString(
            req.body.guardian_name,
            "Guardian name",
            150
        );

        const guardianPhoneResult = normalizeOptionalString(
            req.body.guardian_phone,
            "Guardian phone",
            30
        );

        const addressResult = normalizeOptionalString(
            req.body.address,
            "Address",
            1000
        );

        for (const result of [
            dateOfBirthResult,
            admissionDateResult,
            phoneResult,
            guardianNameResult,
            guardianPhoneResult,
            addressResult
        ]) {
            if (!result.valid) {
                return sendError(res, 400, result.message);
            }
        }

        const admission_number = admissionResult.value;

        // Check duplicate admission number before creating an Auth user.
        const { data: existingStudent, error: lookupError } = await supabase
            .from("students")
            .select("id")
            .eq("admission_number", admission_number)
            .maybeSingle();

        if (lookupError) {
            console.error("Admission number lookup error:", lookupError.message);
            return sendError(res, 500, "Unable to validate admission number.");
        }

        if (existingStudent) {
            return sendError(
                res,
                409,
                "This admission number is already in use."
            );
        }

        userId = await createAuthProfile({
            full_name,
            email,
            password,
            role: "student"
        });

        const studentRecord = {
            profile_id: userId,
            class_id: normalizedClassId,
            admission_number,
            full_name,
            date_of_birth: dateOfBirthResult.value,
            gender: gender || null,
            email,
            phone: phoneResult.value,
            guardian_name: guardianNameResult.value,
            guardian_phone: guardianPhoneResult.value,
            address: addressResult.value,
            status: "active"
        };

        // Only include admission_date when provided.
        // Otherwise PostgreSQL applies its CURRENT_DATE default.
        if (admissionDateResult.value) {
            studentRecord.admission_date = admissionDateResult.value;
        }

        const { error: studentError } = await supabase
            .from("students")
            .insert(studentRecord);

        if (studentError) {
            console.error("Student record creation error:", studentError.message);
            await cleanupCreatedAccount(userId);
            userId = null;

            const status = getDatabaseErrorStatus(studentError);

            return sendError(
                res,
                status,
                status === 409
                    ? "This admission number or account is already in use."
                    : "Unable to create student record. Please check the supplied information."
            );
        }

        return res.status(201).json({
            success: true,
            message: "Student account created successfully.",
            student: {
                id: userId,
                full_name,
                email,
                admission_number,
                role: "student"
            }
        });

    } catch (error) {
        console.error("Student account creation error:", error.message);

        if (userId) {
            await cleanupCreatedAccount(userId, "students");
        }

        return sendError(
            res,
            error.status || 500,
            error.status
                ? error.message
                : "An unexpected error occurred while creating the student account."
        );
    }
}

// --------------------------------------------------
// EXPORT CONTROLLERS
// --------------------------------------------------

module.exports = {
    login,
    logout,
    createTeacher,
    createStudent
};

