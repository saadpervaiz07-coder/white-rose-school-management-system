
// backend/controllers/academicYears.controller.js


const supabase = require("../config/supabase");

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const sendError = (res, status, message) =>
    res.status(status).json({ success: false, message });

function isValidDate(value) {
    if (typeof value !== "string" || !DATE_REGEX.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

function validateDates(startDate, endDate) {
    if (!isValidDate(startDate) || !isValidDate(endDate)) {
        return "Both start_date and end_date must be valid dates in YYYY-MM-DD format.";
    }

    if (endDate <= startDate) {
        return "end_date must be later than start_date.";
    }

    return null;
}

async function activateAcademicYear(id) {
    const { data, error } = await supabase.rpc(
        "activate_academic_year",
        {
            p_academic_year_id: id,
        }
    );

    if (error) throw error;

    const activatedYear = Array.isArray(data) ? data[0] : data;

    if (!activatedYear) {
        throw new Error("Academic year activation returned no record.");
    }

    return activatedYear;
}

// GET /api/academic-years
exports.getAllAcademicYears = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from("academic_years")
            .select("*")
            .order("start_date", { ascending: false });

        if (error) throw error;

        return res.status(200).json({
            success: true,
            count: data.length,
            academic_years: data,
        });
    } catch (error) {
        console.error("getAllAcademicYears:", error);
        return sendError(res, 500, "Unable to retrieve academic years.");
    }
};

// GET /api/academic-years/:id
exports.getAcademicYearById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid academic year ID.");
        }

        const { data, error } = await supabase
            .from("academic_years")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return sendError(res, 404, "Academic year not found.");
        }

        return res.status(200).json({
            success: true,
            academic_year: data,
        });
    } catch (error) {
        console.error("getAcademicYearById:", error);
        return sendError(res, 500, "Unable to retrieve academic year.");
    }
};

// POST /api/academic-years
exports.createAcademicYear = async (req, res) => {
    try {
        const {
            name,
            start_date,
            end_date,
            is_active = false,
        } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 100
        ) {
            return sendError(
                res,
                400,
                "Academic year name is required and must not exceed 100 characters."
            );
        }

        const dateError = validateDates(start_date, end_date);

        if (dateError) {
            return sendError(res, 400, dateError);
        }

        if (typeof is_active !== "boolean") {
            return sendError(res, 400, "is_active must be a boolean.");
        }

        const cleanName = name.trim();

        const { data: existing, error: existingError } = await supabase
            .from("academic_years")
            .select("id")
            .ilike("name", cleanName)
            .limit(1);

        if (existingError) throw existingError;

        if (existing.length > 0) {
            return sendError(res, 409, "Academic year already exists.");
        }

        // Always create inactive first.
        // Activation, if requested, happens through the database function.
        const { data: created, error: createError } = await supabase
            .from("academic_years")
            .insert({
                name: cleanName,
                start_date,
                end_date,
                is_active: false,
            })
            .select("*")
            .single();

        if (createError) {
            if (createError.code === "23505") {
                return sendError(res, 409, "Academic year already exists.");
            }

            throw createError;
        }

        let finalYear = created;

        if (is_active) {
            try {
                finalYear = await activateAcademicYear(created.id);
            } catch (activationError) {
                console.error(
                    "Academic year activation failed:",
                    activationError
                );

                // Remove the newly created inactive record if activation fails.
                const { error: cleanupError } = await supabase
                    .from("academic_years")
                    .delete()
                    .eq("id", created.id);

                if (cleanupError) {
                    console.error(
                        "Academic year cleanup failed:",
                        cleanupError
                    );
                }

                return sendError(
                    res,
                    500,
                    "Academic year was created but could not be activated."
                );
            }
        }

        return res.status(201).json({
            success: true,
            message: "Academic year created successfully.",
            academic_year: finalYear,
        });
    } catch (error) {
        console.error("createAcademicYear:", error);
        return sendError(res, 500, "Unable to create academic year.");
    }
};

// PUT /api/academic-years/:id
exports.updateAcademicYear = async (req, res) => {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid academic year ID.");
        }

        const { data: existing, error: findError } = await supabase
            .from("academic_years")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (findError) throw findError;

        if (!existing) {
            return sendError(res, 404, "Academic year not found.");
        }

        const { name, start_date, end_date, is_active } = req.body;

        const updates = {};

        if (name !== undefined) {
            if (
                typeof name !== "string" ||
                !name.trim() ||
                name.trim().length > 100
            ) {
                return sendError(res, 400, "Invalid academic year name.");
            }

            updates.name = name.trim();
        }

        if (start_date !== undefined) {
            updates.start_date = start_date;
        }

        if (end_date !== undefined) {
            updates.end_date = end_date;
        }

        const nextStartDate = updates.start_date ?? existing.start_date;
        const nextEndDate = updates.end_date ?? existing.end_date;

        const dateError = validateDates(nextStartDate, nextEndDate);

        if (dateError) {
            return sendError(res, 400, dateError);
        }

        if (is_active !== undefined && typeof is_active !== "boolean") {
            return sendError(res, 400, "is_active must be a boolean.");
        }

        if (is_active !== undefined) {
            updates.is_active = is_active;
        }

        if (Object.keys(updates).length === 0) {
            return sendError(
                res,
                400,
                "No valid fields provided for update."
            );
        }

        if (updates.name) {
            const { data: duplicate, error: duplicateError } = await supabase
                .from("academic_years")
                .select("id")
                .ilike("name", updates.name)
                .neq("id", id)
                .limit(1);

            if (duplicateError) throw duplicateError;

            if (duplicate.length > 0) {
                return sendError(
                    res,
                    409,
                    "Academic year name already exists."
                );
            }
        }

        // Remove is_active from ordinary updates.
        // Activation is handled by the atomic database function.
        const { is_active: requestedActive, ...ordinaryUpdates } = updates;

        let updatedYear = existing;

        if (Object.keys(ordinaryUpdates).length > 0) {
            const { data, error } = await supabase
                .from("academic_years")
                .update(ordinaryUpdates)
                .eq("id", id)
                .select("*")
                .single();

            if (error) {
                if (error.code === "23505") {
                    return sendError(
                        res,
                        409,
                        "Academic year name already exists."
                    );
                }

                throw error;
            }

            updatedYear = data;
        }

        if (requestedActive === true) {
            updatedYear = await activateAcademicYear(id);
        } else if (requestedActive === false) {
            const { data, error } = await supabase
                .from("academic_years")
                .update({ is_active: false })
                .eq("id", id)
                .select("*")
                .single();

            if (error) throw error;

            updatedYear = data;
        }

        return res.status(200).json({
            success: true,
            message: "Academic year updated successfully.",
            academic_year: updatedYear,
        });
    } catch (error) {
        console.error("updateAcademicYear:", error);

        if (error.code === "23505") {
            return sendError(
                res,
                409,
                "Another academic year is already active."
            );
        }

        return sendError(res, 500, "Unable to update academic year.");
    }
};

// DELETE /api/academic-years/:id
exports.deleteAcademicYear = async (req, res) => {
    try {
        const { id } = req.params;

        if (!UUID_REGEX.test(id)) {
            return sendError(res, 400, "Invalid academic year ID.");
        }

        const { data: existing, error: findError } = await supabase
            .from("academic_years")
            .select("id, is_active")
            .eq("id", id)
            .maybeSingle();

        if (findError) throw findError;

        if (!existing) {
            return sendError(res, 404, "Academic year not found.");
        }

        if (existing.is_active) {
            return sendError(
                res,
                409,
                "The active academic year cannot be deleted. Activate another academic year first."
            );
        }

        const { count, error: classError } = await supabase
            .from("classes")
            .select("id", { count: "exact", head: true })
            .eq("academic_year_id", id);

        if (classError) throw classError;

        if (count > 0) {
            return sendError(
                res,
                409,
                "Cannot delete this academic year because classes are associated with it."
            );
        }

        const { error } = await supabase
            .from("academic_years")
            .delete()
            .eq("id", id);

        if (error) {
            if (error.code === "23503") {
                return sendError(
                    res,
                    409,
                    "Cannot delete this academic year because other records are associated with it."
                );
            }

            throw error;
        }

        return res.status(200).json({
            success: true,
            message: "Academic year deleted successfully.",
        });
    } catch (error) {
        console.error("deleteAcademicYear:", error);
        return sendError(res, 500, "Unable to delete academic year.");
    }
};


