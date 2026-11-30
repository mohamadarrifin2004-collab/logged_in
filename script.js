const SUPABASE_URL = "https://mhazmajqpihsujncbntq.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_5fM3v1eldBoqS0WnGrrRJQ_iUuObskn";

const supabaseClient = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);


let currentUser = null;
let sets = [];

let selectedWorkoutType = "";
let manageSelectedWorkoutType = "Upper";

let sortOrder = "newest";
let editingSetId = null;

let isBodyweight = false;
let isPasswordRecovery = false;
let isSavingSet = false;

let currentPage = "logger";

let exerciseLists = {
    Upper: [],
    Lower: [],
    Arms: [],
    Core: []
};


/* AUTHENTICATION */

async function signUp() {

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    if (email === "" || password === "") {
        alert("Please enter email and password");
        return;
    }

    const { error } = await supabaseClient.auth.signUp({
        email: email,
        password: password
    });

    if (error) {
        alert(error.message);
        return;
    }

    alert("Account created. Check your email if confirmation is required.");
}


async function signIn() {

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    if (email === "" || password === "") {
        alert("Please enter email and password");
        return;
    }

    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
    });

    if (error) {
        alert(error.message);
        return;
    }

    isPasswordRecovery = false;

    await initializeApp(data.user);
}


async function initializeApp(user) {

    currentUser = user;

    document.getElementById("authPage").style.display = "none";
    document.getElementById("resetPasswordPage").style.display = "none";
    document.getElementById("appPage").style.display = "block";

    cancelEdit();

    setDefaultDate();

    selectUpper();

    selectManageWorkoutType("Upper");

    await loadWorkoutSets();
    await loadExerciseLists();

    showLoggerPage();
}


async function signOut() {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert(error.message);
        return;
    }

    resetAppState();

    document.getElementById("authPage").style.display = "block";
    document.getElementById("resetPasswordPage").style.display = "none";
    document.getElementById("appPage").style.display = "none";
}


function resetAppState() {

    currentUser = null;

    sets = [];

    exerciseLists = {
        Upper: [],
        Lower: [],
        Arms: [],
        Core: []
    };

    selectedWorkoutType = "";
    manageSelectedWorkoutType = "Upper";

    isPasswordRecovery = false;

    cancelEdit();

    document.getElementById("exercise").innerHTML = "";
    document.getElementById("previousWorkout").textContent = "";

    renderTodayWorkout();
    renderSets();
    renderExerciseList();
}


async function checkSession() {

    const urlParams = new URLSearchParams(window.location.search);

    const isResetLink = urlParams.get("reset") === "true";

    if (isResetLink === true) {

        isPasswordRecovery = true;

        document.getElementById("authPage").style.display = "none";
        document.getElementById("appPage").style.display = "none";
        document.getElementById("resetPasswordPage").style.display = "block";

        return;
    }

    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        alert(error.message);
        return;
    }

    if (data.session === null) {

        document.getElementById("authPage").style.display = "block";
        document.getElementById("resetPasswordPage").style.display = "none";
        document.getElementById("appPage").style.display = "none";

        return;
    }

    if (isPasswordRecovery === true) {

        document.getElementById("authPage").style.display = "none";
        document.getElementById("resetPasswordPage").style.display = "block";
        document.getElementById("appPage").style.display = "none";

        return;
    }

    await initializeApp(data.session.user);
}


async function sendPasswordReset() {

    const email = document.getElementById("email").value;

    if (email === "") {
        alert("Please enter your email first");
        return;
    }

    const { error } = await supabaseClient.auth.resetPasswordForEmail(
        email,
        {
            redirectTo: `${window.location.origin}?reset=true`
        }
    );

    if (error) {
        alert(error.message);
        return;
    }

    alert("Password reset email sent. Check your inbox.");
}


async function updatePassword() {

    const newPassword = document.getElementById("newPassword").value;

    if (newPassword === "") {
        alert("Please enter a new password");
        return;
    }

    if (newPassword.length < 6) {
        alert("Password should be at least 6 characters");
        return;
    }

    const { error } = await supabaseClient.auth.updateUser({
        password: newPassword
    });

    if (error) {
        alert(error.message);
        return;
    }

    alert("Password updated. Please log in again.");

    const { error: signOutError } = await supabaseClient.auth.signOut();

    if (signOutError) {
        alert(signOutError.message);
        return;
    }

    window.history.replaceState(
        {},
        document.title,
        window.location.origin
    );

    resetAppState();

    document.getElementById("newPassword").value = "";

    document.getElementById("resetPasswordPage").style.display = "none";
    document.getElementById("authPage").style.display = "block";
    document.getElementById("appPage").style.display = "none";
}


/* PAGE NAVIGATION */

function showPage(page) {

    currentPage = page;

    document.getElementById("loggerPage").style.display =
        page === "logger" ? "block" : "none";

    document.getElementById("historyPage").style.display =
        page === "history" ? "block" : "none";

    document.getElementById("manageExercisesPage").style.display =
        page === "manage" ? "block" : "none";

    highlightPageNavigation();
}


function showLoggerPage() {

    showPage("logger");

    renderExerciseDropdown();
    renderPreviousWorkouts();
    renderTodayWorkout();
}


function showHistoryPage() {

    showPage("history");

    renderSets();

    window.scrollTo(0, 0);
}


function showManageExercisesPage() {

    showPage("manage");

    renderExerciseList();

    window.scrollTo(0, 0);
}


function highlightPageNavigation() {

    const buttons = {
        logger: document.getElementById("loggerNavButton"),
        history: document.getElementById("historyNavButton"),
        manage: document.getElementById("manageNavButton")
    };

    Object.keys(buttons).forEach(function(page) {

        const isSelected = page === currentPage;

        buttons[page].classList.toggle(
            "active-page",
            isSelected
        );

        buttons[page].setAttribute(
            "aria-pressed",
            String(isSelected)
        );

    });
}


/* DATE AND SORT */

function getTodayDate() {

    const today = new Date();

    const year = today.getFullYear();

    const month = String(
        today.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        today.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function setDefaultDate() {

    const dateInput = document.getElementById("workoutDate");

    const today = getTodayDate();

    dateInput.value = today;
    dateInput.max = today;
}


function formatDate(dateString) {

    const date = new Date(dateString + "T12:00:00");

    return date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


function handleWorkoutDateChange() {

    renderPreviousWorkouts();

    renderTodayWorkout();
}


function toggleSortOrder() {

    sortOrder = sortOrder === "newest"
        ? "oldest"
        : "newest";

    renderSets();
}


/* QUICK INPUT HELPERS */

function setReps(value) {

    document.getElementById("reps").value = value;
}


function toggleBodyweight() {

    setBodyweightMode(!isBodyweight);
}


function setBodyweightMode(value) {

    const weightInput = document.getElementById("weight");

    const bodyweightButton =
        document.getElementById("bodyweightButton");

    isBodyweight = value;

    if (isBodyweight === true) {

        weightInput.value = "";
        weightInput.disabled = true;
        weightInput.placeholder = "Bodyweight";

        bodyweightButton.classList.add("active-button");

    } else {

        weightInput.disabled = false;
        weightInput.placeholder = "Weight kg";

        bodyweightButton.classList.remove("active-button");
    }

    bodyweightButton.setAttribute(
        "aria-pressed",
        String(isBodyweight)
    );
}


function turnOffBodyweight() {

    const weightInput = document.getElementById("weight");

    if (weightInput.value !== "") {

        setBodyweightMode(false);
    }
}


function formatWeightAndReps(weight, reps) {

    if (weight === "BW") {

        return `BW x ${reps}`;
    }

    return `${weight}kg x ${reps}`;
}


/* WORKOUT CATEGORY SELECTION */

function selectUpper() {

    selectedWorkoutType = "Upper";

    renderExerciseDropdown();
}


function selectLower() {

    selectedWorkoutType = "Lower";

    renderExerciseDropdown();
}


function selectArms() {

    selectedWorkoutType = "Arms";

    renderExerciseDropdown();
}


function selectCore() {

    selectedWorkoutType = "Core";

    renderExerciseDropdown();
}


/* CATEGORY HIGHLIGHTING */

function highlightSelectedCategory() {

    const buttons = {
        Upper: document.getElementById("upperButton"),
        Lower: document.getElementById("lowerButton"),
        Arms: document.getElementById("armsButton"),
        Core: document.getElementById("coreButton")
    };

    Object.keys(buttons).forEach(function(category) {

        const button = buttons[category];

        const isSelected = category === selectedWorkoutType;

        button.classList.toggle(
            "active-category",
            isSelected
        );

        button.setAttribute(
            "aria-pressed",
            String(isSelected)
        );

    });
}


function highlightManageCategory() {

    const buttons = {
        Upper: document.getElementById("manageUpperButton"),
        Lower: document.getElementById("manageLowerButton"),
        Arms: document.getElementById("manageArmsButton"),
        Core: document.getElementById("manageCoreButton")
    };

    Object.keys(buttons).forEach(function(category) {

        const button = buttons[category];

        const isSelected = category === manageSelectedWorkoutType;

        button.classList.toggle(
            "active-category",
            isSelected
        );

        button.setAttribute(
            "aria-pressed",
            String(isSelected)
        );

    });
}


/* EXERCISE DROPDOWN */

function renderExerciseDropdown() {

    highlightSelectedCategory();

    const exerciseDropdown =
        document.getElementById("exercise");

    const previousSelection = exerciseDropdown.value;

    exerciseDropdown.innerHTML = "";

    if (selectedWorkoutType === "") {

        renderPreviousWorkouts();

        return;
    }

    const exercises = [
        ...(exerciseLists[selectedWorkoutType] || [])
    ];


    // Preserve historical workout editing after
    // an exercise has been removed or reclassified.

    const editingSet = sets.find(
        set => set.id === editingSetId
    );

    if (
        editingSet &&
        editingSet.workoutType === selectedWorkoutType &&
        !exercises.includes(editingSet.exercise)
    ) {
        exercises.push(editingSet.exercise);
    }


    exercises.forEach(function(exercise) {

        const option = document.createElement("option");

        option.value = exercise;
        option.textContent = exercise;

        exerciseDropdown.appendChild(option);
    });


    // Preserve the selected exercise when possible.

    if (exercises.includes(previousSelection)) {

        exerciseDropdown.value = previousSelection;
    }

    renderPreviousWorkouts();
}


/* SUPABASE WORKOUT SETS */

async function loadWorkoutSets() {

    if (currentUser === null) {
        return;
    }

    const userId = currentUser.id;

    const loadedRows = [];

    const pageSize = 500;

    let start = 0;

    // Retrieve all workout records in batches.
    // This prevents older records being hidden
    // by Supabase's usual per-request row limit.

    while (true) {

        const { data, error } = await supabaseClient
            .from("workout_sets")
            .select("*")
            .eq("user_id", userId)
            .order("workout_date", { ascending: false })
            .order("id", { ascending: false })
            .range(start, start + pageSize - 1);

        if (error) {

            alert(error.message);

            return;
        }

        loadedRows.push(...data);

        if (data.length === 0) {
            break;
        }

        start += data.length;
    }

    if (currentUser?.id !== userId) {
        return;
    }

    sets = loadedRows.map(function(row) {

        return {
            id: row.id,
            date: row.workout_date,
            workoutType: row.workout_type,
            exercise: row.exercise,
            weight: row.weight,
            reps: row.reps
        };
    });

    renderTodayWorkout();

    renderSets();

    renderPreviousWorkouts();
}


/* ADD OR UPDATE WORKOUT SET */

async function addSet() {

    if (isSavingSet === true) {
        return;
    }

    if (currentUser === null) {

        alert("Please sign in first");

        return;
    }

    const exercise =
        document.getElementById("exercise").value;

    const workoutDate =
        document.getElementById("workoutDate").value;

    const weightInput =
        document.getElementById("weight").value;

    const repsInput =
        document.getElementById("reps").value;

    const reps = Number(repsInput);

    const weight = isBodyweight === true
        ? "BW"
        : weightInput;


    /* Input validation */

    if (
        selectedWorkoutType === "" ||
        exercise === "" ||
        workoutDate === "" ||
        repsInput === ""
    ) {
        alert("Please fill in exercise, date and reps");

        return;
    }

    if (
        isBodyweight === false &&
        weightInput === ""
    ) {
        alert("Please enter a weight or select BW");

        return;
    }

    if (
        !Number.isInteger(reps) ||
        reps <= 0
    ) {
        alert("Reps must be a positive whole number");

        return;
    }

    if (
        isBodyweight === false &&
        (
            !Number.isFinite(Number(weightInput)) ||
            Number(weightInput) < 0
        )
    ) {
        alert("Please enter a valid weight");

        return;
    }

    if (workoutDate > getTodayDate()) {

        alert("You cannot log a workout for a future date");

        return;
    }


    const workoutData = {
        workout_date: workoutDate,
        workout_type: selectedWorkoutType,
        exercise: exercise,
        weight: weight,
        reps: reps
    };

    const setButton =
        document.getElementById("setButton");

    const wasEditing = editingSetId !== null;

    const savedId = editingSetId;

    isSavingSet = true;

    setButton.disabled = true;


    try {

        let result;

        if (wasEditing === false) {

            // Insert a new workout record.

            result = await supabaseClient
                .from("workout_sets")
                .insert({
                    user_id: currentUser.id,
                    ...workoutData
                });

        } else {

            // Update an existing workout record.

            result = await supabaseClient
                .from("workout_sets")
                .update(workoutData)
                .eq("user_id", currentUser.id)
                .eq("id", savedId);
        }

        if (result.error) {

            alert(result.error.message);

            return;
        }

        editingSetId = null;

        updateEditButtons();

        if (isBodyweight === false) {

            document.getElementById("weight").value = "";
        }

        document.getElementById("reps").value = "";

        await loadWorkoutSets();

        if (wasEditing === true) {

            renderExerciseDropdown();
        }

    } catch (error) {

        alert(error.message);

    } finally {

        isSavingSet = false;

        setButton.disabled = false;
    }
}


/* DELETE WORKOUT SET */

async function deleteSet(id) {

    if (currentUser === null) {
        return;
    }

    const confirmDelete = confirm("Delete this set?");

    if (confirmDelete === false) {
        return;
    }

    const { error } = await supabaseClient
        .from("workout_sets")
        .delete()
        .eq("user_id", currentUser.id)
        .eq("id", id);

    if (error) {

        alert(error.message);

        return;
    }

    if (editingSetId === id) {

        cancelEdit();
    }

    await loadWorkoutSets();
}


/* EDIT WORKOUT SET */

function editSet(id) {

    const setToEdit = sets.find(function(set) {

        return set.id === id;
    });

    if (setToEdit === undefined) {

        alert("Set not found");

        return;
    }

    editingSetId = id;

    selectedWorkoutType = setToEdit.workoutType;

    showLoggerPage();

    document.getElementById("exercise").value =
        setToEdit.exercise;

    document.getElementById("workoutDate").value =
        setToEdit.date;

    document.getElementById("reps").value =
        setToEdit.reps;

    if (setToEdit.weight === "BW") {

        setBodyweightMode(true);

    } else {

        setBodyweightMode(false);

        document.getElementById("weight").value =
            setToEdit.weight;
    }

    updateEditButtons();

    renderPreviousWorkouts();

    renderTodayWorkout();

    window.scrollTo(0, 0);
}


function cancelEdit() {

    editingSetId = null;

    document.getElementById("weight").value = "";

    document.getElementById("reps").value = "";

    setBodyweightMode(false);

    updateEditButtons();

    renderExerciseDropdown();
}


function updateEditButtons() {

    const isEditing = editingSetId !== null;

    document.getElementById("setButton").textContent =
        isEditing ? "Save Edit" : "Add Set";

    document.getElementById("cancelEditButton").style.display =
        isEditing ? "inline-block" : "none";
}


/* SUPABASE EXERCISE LISTS */

async function loadExerciseLists(createDefaults = true) {

    if (currentUser === null) {
        return;
    }

    const { data, error } = await supabaseClient
        .from("exercise_lists")
        .select("*")
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: true });

    if (error) {

        alert(error.message);

        return;
    }

    exerciseLists = {
        Upper: [],
        Lower: [],
        Arms: [],
        Core: []
    };

    data.forEach(function(row) {

        if (exerciseLists[row.workout_type] !== undefined) {

            exerciseLists[row.workout_type].push(
                row.exercise_name
            );
        }
    });


    // Create default exercises only when the account
    // has no exercise records at all.

    if (data.length === 0 && createDefaults === true) {

        const createdDefaults = await createDefaultExercises();

        if (createdDefaults === true) {

            await loadExerciseLists(false);
        }

        return;
    }

    renderExerciseDropdown();

    renderExerciseList();
}


async function createDefaultExercises() {

    if (currentUser === null) {
        return false;
    }

    const defaultExercises = [

        // Upper

        { workout_type: "Upper", exercise_name: "Pullups" },
        { workout_type: "Upper", exercise_name: "Bench Press" },
        { workout_type: "Upper", exercise_name: "Lateral Raises" },
        { workout_type: "Upper", exercise_name: "Shoulder Press" },
        { workout_type: "Upper", exercise_name: "Pullovers" },

        // Lower

        { workout_type: "Lower", exercise_name: "Squats" },
        { workout_type: "Lower", exercise_name: "Leg Extension" },
        { workout_type: "Lower", exercise_name: "Leg Curls" },
        { workout_type: "Lower", exercise_name: "Calf Raises" },

        // Arms

        { workout_type: "Arms", exercise_name: "Curls" },

        // Core

        { workout_type: "Core", exercise_name: "Plank" },
        { workout_type: "Core", exercise_name: "Sit Ups" },
        { workout_type: "Core", exercise_name: "Leg Raises" },
        { workout_type: "Core", exercise_name: "Russian Twists" },
        { workout_type: "Core", exercise_name: "Cable Crunches" }
    ];

    const rows = defaultExercises.map(function(exercise) {

        return {
            user_id: currentUser.id,
            workout_type: exercise.workout_type,
            exercise_name: exercise.exercise_name
        };
    });

    const { error } = await supabaseClient
        .from("exercise_lists")
        .insert(rows);

    if (error) {

        alert(error.message);

        return false;
    }

    return true;
}


/* MANAGE EXERCISES */

function selectManageWorkoutType(workoutType) {

    manageSelectedWorkoutType = workoutType;

    document.getElementById("manageExerciseTypeDisplay").textContent =
        `Selected: ${manageSelectedWorkoutType}`;

    renderExerciseList();
}


async function addCustomExercise() {

    const customExerciseInput =
        document.getElementById("customExercise");

    const newExercise = customExerciseInput.value.trim();

    if (currentUser === null) {

        alert("Please sign in first");

        return;
    }

    if (newExercise === "") {

        alert("Please enter an exercise name");

        return;
    }

    const category = manageSelectedWorkoutType;

    const exercises = exerciseLists[category] || [];

    const alreadyExists = exercises.some(function(exercise) {

        return exercise.toLowerCase() ===
            newExercise.toLowerCase();
    });

    if (alreadyExists === true) {

        alert("This exercise already exists");

        return;
    }

    const { error } = await supabaseClient
        .from("exercise_lists")
        .insert({
            user_id: currentUser.id,
            workout_type: category,
            exercise_name: newExercise
        });

    if (error) {

        alert(error.message);

        return;
    }

    customExerciseInput.value = "";

    await loadExerciseLists(false);

    if (selectedWorkoutType === category) {

        document.getElementById("exercise").value =
            newExercise;

        renderPreviousWorkouts();
    }
}


function renderExerciseList() {

    highlightManageCategory();

    const list = document.getElementById("exerciseList");

    list.innerHTML = "";

    const exercises =
        exerciseLists[manageSelectedWorkoutType] || [];

    if (exercises.length === 0) {

        const emptyMessage = document.createElement("li");

        emptyMessage.className = "empty-message";

        emptyMessage.textContent = "No exercises found.";

        list.appendChild(emptyMessage);

        return;
    }


    exercises.forEach(function(exercise) {

        const item = document.createElement("li");

        const exerciseName = document.createElement("span");

        exerciseName.textContent = exercise;

        item.appendChild(exerciseName);


        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Delete";

        deleteButton.onclick = function() {

            deleteCustomExercise(exercise);
        };

        item.appendChild(deleteButton);

        list.appendChild(item);
    });
}


async function deleteCustomExercise(exerciseName) {

    if (currentUser === null) {
        return;
    }

    const confirmDelete = confirm(
        `Delete ${exerciseName} from your exercise list? ` +
        `Your workout history will be retained by the app.`
    );

    if (confirmDelete === false) {
        return;
    }

    const { error } = await supabaseClient
        .from("exercise_lists")
        .delete()
        .eq("user_id", currentUser.id)
        .eq("workout_type", manageSelectedWorkoutType)
        .eq("exercise_name", exerciseName);

    if (error) {

        alert(error.message);

        return;
    }

    await loadExerciseLists(false);

    renderPreviousWorkouts();
}


/* PREVIOUS WORKOUT DISPLAY */

function renderPreviousWorkouts() {

    const selectedExercise =
        document.getElementById("exercise").value;

    const selectedDate =
        document.getElementById("workoutDate").value;

    const display =
        document.getElementById("previousWorkout");

    if (
        selectedExercise === "" ||
        selectedDate === ""
    ) {
        display.textContent = "";

        return;
    }


    // Match by exercise name rather than category.
    // This allows historical Upper arm exercises
    // to remain visible after moving to Arms.

    const previousSets = sets.filter(function(set) {

        return (
            set.exercise === selectedExercise &&
            set.date < selectedDate
        );
    });

    if (previousSets.length === 0) {

        display.textContent = "No previous record";

        return;
    }

    previousSets.sort(function(a, b) {

        return b.date.localeCompare(a.date);
    });

    const previousDate = previousSets[0].date;

    const setsFromPreviousDate = previousSets.filter(
        function(set) {

            return set.date === previousDate;
        }
    );

    const setTexts = setsFromPreviousDate.map(
        function(set) {

            return formatWeightAndReps(
                set.weight,
                set.reps
            );
        }
    );

    display.textContent =
        `Last ${selectedExercise} on ` +
        `${formatDate(previousDate)}: ` +
        `${setTexts.join(", ")}`;
}


/* CREATE WORKOUT SET CHIP */

function createSetChip(set) {

    const chip = document.createElement("span");

    chip.className = "set-chip";


    const setText = document.createElement("span");

    setText.textContent = formatWeightAndReps(
        set.weight,
        set.reps
    );

    chip.appendChild(setText);


    /* Edit button */

    const editButton = document.createElement("button");

    editButton.textContent = "✎";

    editButton.title = "Edit";

    editButton.setAttribute(
        "aria-label",
        `Edit ${set.exercise} set`
    );

    editButton.onclick = function() {

        editSet(set.id);
    };

    chip.appendChild(editButton);


    /* Delete button */

    const deleteButton = document.createElement("button");

    deleteButton.textContent = "×";

    deleteButton.title = "Delete";

    deleteButton.setAttribute(
        "aria-label",
        `Delete ${set.exercise} set`
    );

    deleteButton.onclick = function() {

        deleteSet(set.id);
    };

    chip.appendChild(deleteButton);

    return chip;
}


/* GROUP WORKOUTS BY EXERCISE */

function groupSetsByExercise(workoutSets) {

    const grouped = new Map();

    workoutSets.forEach(function(set) {

        const exerciseKey =
            `${set.workoutType} - ${set.exercise}`;

        if (!grouped.has(exerciseKey)) {

            grouped.set(exerciseKey, []);
        }

        grouped.get(exerciseKey).push(set);
    });

    return grouped;
}


function appendExerciseGroups(list, workoutSets) {

    const grouped = groupSetsByExercise(workoutSets);

    grouped.forEach(function(exerciseSets, exerciseKey) {

        const item = document.createElement("li");

        const label = document.createElement("span");

        label.className = "exercise-label";

        label.textContent = `${exerciseKey}: `;

        item.appendChild(label);


        exerciseSets.forEach(function(set) {

            item.appendChild(createSetChip(set));
        });

        list.appendChild(item);
    });
}


/* TODAY'S OR SELECTED DAY'S WORKOUT */

function renderTodayWorkout() {

    const selectedDate =
        document.getElementById("workoutDate").value;

    const heading =
        document.getElementById("sessionHeading");

    const dateDisplay =
        document.getElementById("sessionDate");

    const list =
        document.getElementById("todaySetList");

    list.innerHTML = "";


    if (selectedDate === "") {

        heading.textContent = "Selected Day's Workout";

        dateDisplay.textContent = "Select a workout date";

        document.getElementById("exerciseCount").textContent = "0";

        document.getElementById("setCount").textContent = "0";

        document.getElementById("totalReps").textContent = "0";

        return;
    }


    // Update the section heading based on the selected date.

    if (selectedDate === getTodayDate()) {

        heading.textContent = "Today's Workout";

    } else {

        heading.textContent = "Selected Day's Workout";
    }

    dateDisplay.textContent = formatDate(selectedDate);


    // Retrieve all workouts for the selected date.

    const todaySets = sets.filter(function(set) {

        return set.date === selectedDate;
    });


    /* Calculate workout summary */

    const uniqueExercises = new Set(
        todaySets.map(function(set) {

            return set.exercise;
        })
    );

    const exerciseCount = uniqueExercises.size;

    const setCount = todaySets.length;

    const totalReps = todaySets.reduce(
        function(total, set) {

            return total + (Number(set.reps) || 0);

        }, 0
    );


    /* Display workout summary */

    document.getElementById("exerciseCount").textContent =
        exerciseCount;

    document.getElementById("setCount").textContent =
        setCount;

    document.getElementById("totalReps").textContent =
        totalReps;


    if (todaySets.length === 0) {

        const emptyMessage = document.createElement("li");

        emptyMessage.className = "empty-message";

        emptyMessage.textContent =
            "No workouts logged for this date.";

        list.appendChild(emptyMessage);

        return;
    }


    appendExerciseGroups(list, todaySets);
}


/* FULL WORKOUT HISTORY */

function renderSets() {

    const list = document.getElementById("setList");

    const sortButton = document.getElementById("sortButton");

    list.innerHTML = "";

    sortButton.textContent =
        sortOrder === "newest"
            ? "Newest First"
            : "Oldest First";


    if (sets.length === 0) {

        const emptyMessage = document.createElement("li");

        emptyMessage.className = "empty-message";

        emptyMessage.textContent =
            "No workouts logged yet.";

        list.appendChild(emptyMessage);

        return;
    }


    // Copy and sort records without changing
    // the original workout array.

    const displaySets = [...sets];

    displaySets.sort(function(a, b) {

        if (sortOrder === "newest") {

            return b.date.localeCompare(a.date);

        } else {

            return a.date.localeCompare(b.date);
        }
    });


    /* Group workouts by date */

    const groupedByDate = new Map();

    displaySets.forEach(function(set) {

        if (!groupedByDate.has(set.date)) {

            groupedByDate.set(set.date, []);
        }

        groupedByDate.get(set.date).push(set);
    });


    /* Display each date and its workouts */

    groupedByDate.forEach(function(dateSets, date) {

        const dateGroup = document.createElement("li");

        dateGroup.className = "history-date-group";


        const dateHeading = document.createElement("h3");

        dateHeading.textContent = formatDate(date);

        dateGroup.appendChild(dateHeading);


        const dateList = document.createElement("ul");

        dateList.className = "history-exercise-list";

        appendExerciseGroups(dateList, dateSets);

        dateGroup.appendChild(dateList);

        list.appendChild(dateGroup);
    });
}


/* PASSWORD RECOVERY LISTENER */

supabaseClient.auth.onAuthStateChange(
    function(event, session) {

        if (event === "PASSWORD_RECOVERY") {

            isPasswordRecovery = true;

            if (session !== null) {

                currentUser = session.user;
            }

            document.getElementById("authPage").style.display = "none";

            document.getElementById("appPage").style.display = "none";

            document.getElementById("resetPasswordPage").style.display = "block";
        }
    }
);


/* START APP */

setTimeout(function() {

    checkSession();

}, 500);