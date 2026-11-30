const SUPABASE_URL = "https://mhazmajqpihsujncbntq.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_5fM3v1eldBoqS0WnGrrRJQ_iUuObskn";

const supabaseClient = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);


/* APPLICATION STATE */

const categories = ["Upper", "Lower", "Arms", "Core"];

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

let progressMetric = "weight";
let progressChart = null;

let progressSelectedCategory = "Upper";
let includeArchived = false;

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

    if (isSavingSet) {
        return;
    }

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

    progressMetric = "weight";
    progressSelectedCategory = "Upper";
    includeArchived = false;

    document.getElementById("includeArchivedExercises").checked = false;

    destroyProgressChart();

    document.getElementById("progressExercise").innerHTML = "";
    document.getElementById("progressRecentSessions").innerHTML = "";

    document.getElementById("progressMaxWeight").textContent = "—";
    document.getElementById("progressSessions").textContent = "0";
    document.getElementById("progressTotalSets").textContent = "0";

    document.getElementById("progressChartTitle").textContent = "";
    document.getElementById("progressEmptyMessage").textContent = "";
    document.getElementById("progressMetricExplanation").textContent = "";
    document.getElementById("progressExerciseCount").textContent = "";

    document.getElementById("progressPeriod").value = "all";

    cancelEdit();

    document.getElementById("exercise").innerHTML = "";
    document.getElementById("previousWorkout").textContent = "";

    renderTodayWorkout();
    renderSets();
    renderExerciseList();

    showPage("logger");
}


async function checkSession() {

    const urlParams = new URLSearchParams(window.location.search);

    const isResetLink = urlParams.get("reset") === "true";

    if (isResetLink) {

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

    if (isPasswordRecovery) {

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

    const pages = {
        logger: "loggerPage",
        history: "historyPage",
        progress: "progressPage",
        manage: "manageExercisesPage"
    };

    Object.keys(pages).forEach(function(key) {

        document.getElementById(pages[key]).style.display =
            key === page ? "block" : "none";
    });

    highlightPageNavigation();
}


function showLoggerPage() {

    showPage("logger");

    renderExerciseDropdown();
    renderPreviousWorkouts();
    renderTodayWorkout();

    window.scrollTo(0, 0);
}


function showHistoryPage() {

    showPage("history");

    renderSets();

    window.scrollTo(0, 0);
}


function showProgressPage() {

    const previousPage = currentPage;

    const currentExercise =
        document.getElementById("exercise").value;

    // Carry over the selected category and exercise
    // when opening Progress from the Workout Logger.

    if (
        previousPage === "logger" &&
        categories.includes(selectedWorkoutType)
    ) {
        progressSelectedCategory = selectedWorkoutType;
    }

    showPage("progress");

    if (previousPage === "logger") {

        renderProgressExerciseDropdown(currentExercise);

    } else {

        renderProgressExerciseDropdown();
    }

    renderProgress();

    window.scrollTo(0, 0);
}


function showManageExercisesPage() {

    showPage("manage");

    renderExerciseList();

    window.scrollTo(0, 0);
}


function highlightPageNavigation() {

    const buttons = {
        logger: "loggerNavButton",
        history: "historyNavButton",
        progress: "progressNavButton",
        manage: "manageNavButton"
    };

    Object.keys(buttons).forEach(function(page) {

        const button = document.getElementById(buttons[page]);

        const isSelected = page === currentPage;

        button.classList.toggle("active-page", isSelected);

        button.setAttribute(
            "aria-pressed",
            String(isSelected)
        );
    });
}


/* DATE AND SORT */

function getLocalDateString(date) {

    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function getTodayDate() {

    return getLocalDateString(new Date());
}


function setDefaultDate() {

    const dateInput = document.getElementById("workoutDate");

    dateInput.value = getTodayDate();
    dateInput.max = getTodayDate();
}


function formatDate(dateString) {

    const date = new Date(dateString + "T12:00:00");

    return date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


function formatShortDate(dateString) {

    const date = new Date(dateString + "T12:00:00");

    return date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "2-digit"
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

    const button = document.getElementById("bodyweightButton");

    isBodyweight = value;

    if (isBodyweight) {

        weightInput.value = "";
        weightInput.disabled = true;
        weightInput.placeholder = "Bodyweight";

    } else {

        weightInput.disabled = false;
        weightInput.placeholder = "Weight kg";
    }

    button.classList.toggle("active-button", isBodyweight);

    button.setAttribute(
        "aria-pressed",
        String(isBodyweight)
    );
}


function turnOffBodyweight() {

    if (document.getElementById("weight").value !== "") {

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

function highlightCategoryButtons(buttons, selectedCategory) {

    Object.keys(buttons).forEach(function(category) {

        const button = document.getElementById(buttons[category]);

        const isSelected = category === selectedCategory;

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


function highlightSelectedCategory() {

    highlightCategoryButtons(
        {
            Upper: "upperButton",
            Lower: "lowerButton",
            Arms: "armsButton",
            Core: "coreButton"
        },
        selectedWorkoutType
    );
}


function highlightManageCategory() {

    highlightCategoryButtons(
        {
            Upper: "manageUpperButton",
            Lower: "manageLowerButton",
            Arms: "manageArmsButton",
            Core: "manageCoreButton"
        },
        manageSelectedWorkoutType
    );
}


function highlightProgressCategory() {

    highlightCategoryButtons(
        {
            Upper: "progressUpperButton",
            Lower: "progressLowerButton",
            Arms: "progressArmsButton",
            Core: "progressCoreButton"
        },
        progressSelectedCategory
    );
}


/* EXERCISE DROPDOWN */

function renderExerciseDropdown() {

    highlightSelectedCategory();

    const dropdown = document.getElementById("exercise");

    const previousSelection = dropdown.value;

    dropdown.innerHTML = "";

    if (selectedWorkoutType === "") {

        renderPreviousWorkouts();

        return;
    }

    const exercises = [
        ...(exerciseLists[selectedWorkoutType] || [])
    ];

    const editingSet = sets.find(
        set => set.id === editingSetId
    );

    // Keep historical exercises available when editing.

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

        dropdown.appendChild(option);
    });

    if (exercises.includes(previousSelection)) {

        dropdown.value = previousSelection;
    }

    renderPreviousWorkouts();
}


/* LOAD WORKOUT DATA */

async function loadWorkoutSets() {

    if (currentUser === null) {
        return;
    }

    const userId = currentUser.id;

    const loadedRows = [];

    const pageSize = 500;

    let start = 0;

    // Retrieve all workout records in batches.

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

        if (currentUser?.id !== userId) {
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

    if (currentPage === "progress") {

        renderProgressExerciseDropdown();

        renderProgress();
    }
}


/* ADD OR UPDATE WORKOUT SET */

async function addSet() {

    if (isSavingSet) {
        return;
    }

    if (currentUser === null) {

        alert("Please sign in first");

        return;
    }

    const exercise = document.getElementById("exercise").value;

    const workoutDate = document.getElementById("workoutDate").value;

    const weightInput = document.getElementById("weight").value;

    const repsInput = document.getElementById("reps").value;

    const reps = Number(repsInput);

    const weight = isBodyweight ? "BW" : weightInput;

    if (
        selectedWorkoutType === "" ||
        exercise === "" ||
        workoutDate === "" ||
        repsInput === ""
    ) {
        alert("Please fill in exercise, date and reps");

        return;
    }

    if (!isBodyweight && weightInput === "") {

        alert("Please enter a weight or select BW");

        return;
    }

    if (!Number.isInteger(reps) || reps <= 0) {

        alert("Reps must be a positive whole number");

        return;
    }

    if (
        !isBodyweight &&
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

    const userId = currentUser.id;

    const wasEditing = editingSetId !== null;

    const savedId = editingSetId;

    const button = document.getElementById("setButton");

    isSavingSet = true;

    button.disabled = true;

    try {

        let result;

        if (!wasEditing) {

            result = await supabaseClient
                .from("workout_sets")
                .insert({
                    user_id: userId,
                    ...workoutData
                });

        } else {

            result = await supabaseClient
                .from("workout_sets")
                .update(workoutData)
                .eq("user_id", userId)
                .eq("id", savedId);
        }

        if (result.error) {

            alert(result.error.message);

            return;
        }

        if (currentUser?.id !== userId) {
            return;
        }

        editingSetId = null;

        updateEditButtons();

        if (!isBodyweight) {

            document.getElementById("weight").value = "";
        }

        document.getElementById("reps").value = "";

        await loadWorkoutSets();

        if (wasEditing) {

            renderExerciseDropdown();
        }

    } catch (error) {

        alert(error.message);

    } finally {

        isSavingSet = false;

        button.disabled = false;
    }
}


/* DELETE WORKOUT SET */

async function deleteSet(id) {

    if (currentUser === null || isSavingSet) {
        return;
    }

    if (!confirm("Delete this set?")) {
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

    if (isSavingSet) {
        return;
    }

    const setToEdit = sets.find(
        set => set.id === id
    );

    if (!setToEdit) {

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

    if (isSavingSet) {
        return;
    }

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


/* LOAD EXERCISE LISTS */

async function loadExerciseLists(createDefaults = true) {

    if (currentUser === null) {
        return;
    }

    const userId = currentUser.id;

    const { data, error } = await supabaseClient
        .from("exercise_lists")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });

    if (error) {

        alert(error.message);

        return;
    }

    if (currentUser?.id !== userId) {
        return;
    }

    exerciseLists = {
        Upper: [],
        Lower: [],
        Arms: [],
        Core: []
    };

    data.forEach(function(row) {

        if (categories.includes(row.workout_type)) {

            exerciseLists[row.workout_type].push(
                row.exercise_name
            );
        }
    });

    if (data.length === 0 && createDefaults) {

        const createdDefaults = await createDefaultExercises();

        if (createdDefaults) {

            await loadExerciseLists(false);
        }

        return;
    }

    renderExerciseDropdown();

    renderExerciseList();

    if (currentPage === "progress") {

        renderProgressExerciseDropdown();

        renderProgress();
    }
}


async function createDefaultExercises() {

    if (currentUser === null) {
        return false;
    }

    const defaults = {

        Upper: [
            "Pullups",
            "Bench Press",
            "Lateral Raises",
            "Shoulder Press",
            "Pullovers"
        ],

        Lower: [
            "Squats",
            "Leg Extension",
            "Leg Curls",
            "Calf Raises"
        ],

        Arms: [
            "Curls"
        ],

        Core: [
            "Plank",
            "Sit Ups",
            "Leg Raises",
            "Russian Twists",
            "Cable Crunches"
        ]
    };

    const rows = [];

    Object.keys(defaults).forEach(function(category) {

        defaults[category].forEach(function(exercise) {

            rows.push({
                user_id: currentUser.id,
                workout_type: category,
                exercise_name: exercise
            });
        });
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
        `Selected: ${workoutType}`;

    renderExerciseList();
}


async function addCustomExercise() {

    const input = document.getElementById("customExercise");

    const newExercise = input.value.trim();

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

        return exercise.toLowerCase() === newExercise.toLowerCase();
    });

    if (alreadyExists) {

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

    input.value = "";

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

        const message = document.createElement("li");

        message.className = "empty-message";
        message.textContent = "No exercises found.";

        list.appendChild(message);

        return;
    }

    exercises.forEach(function(exercise) {

        const item = document.createElement("li");

        const name = document.createElement("span");

        name.textContent = exercise;

        const button = document.createElement("button");

        button.textContent = "Delete";

        button.onclick = function() {

            deleteCustomExercise(exercise);
        };

        item.appendChild(name);

        item.appendChild(button);

        list.appendChild(item);
    });
}


async function deleteCustomExercise(exerciseName) {

    if (currentUser === null) {
        return;
    }

    if (!confirm(`Delete ${exerciseName} from your exercise list?`)) {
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

    const exercise = document.getElementById("exercise").value;

    const date = document.getElementById("workoutDate").value;

    const display = document.getElementById("previousWorkout");

    if (exercise === "" || date === "") {

        display.textContent = "";

        return;
    }

    const previousSets = sets.filter(function(set) {

        return set.exercise === exercise && set.date < date;
    });

    if (previousSets.length === 0) {

        display.textContent = "No previous record";

        return;
    }

    previousSets.sort(
        (a, b) => b.date.localeCompare(a.date)
    );

    const previousDate = previousSets[0].date;

    const setTexts = previousSets
        .filter(set => set.date === previousDate)
        .map(set => formatWeightAndReps(set.weight, set.reps));

    display.textContent =
        `Last ${exercise} on ${formatDate(previousDate)}: ` +
        setTexts.join(", ");
}


/* CREATE WORKOUT SET CHIP */

function createSetChip(set) {

    const chip = document.createElement("span");

    chip.className = "set-chip";

    const text = document.createElement("span");

    text.textContent = formatWeightAndReps(
        set.weight,
        set.reps
    );

    chip.appendChild(text);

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


/* GROUP SETS BY EXERCISE */

function groupSetsByExercise(workoutSets) {

    const grouped = new Map();

    workoutSets.forEach(function(set) {

        const key = `${set.workoutType} - ${set.exercise}`;

        if (!grouped.has(key)) {

            grouped.set(key, []);
        }

        grouped.get(key).push(set);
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


/* TODAY'S WORKOUT */

function renderTodayWorkout() {

    const date = document.getElementById("workoutDate").value;

    const heading = document.getElementById("sessionHeading");

    const dateDisplay = document.getElementById("sessionDate");

    const list = document.getElementById("todaySetList");

    list.innerHTML = "";

    heading.textContent = date === getTodayDate()
        ? "Today's Workout"
        : "Selected Day's Workout";

    dateDisplay.textContent = date
        ? formatDate(date)
        : "Select a workout date";

    const todaySets = sets.filter(
        set => set.date === date
    );

    const exerciseCount = new Set(
        todaySets.map(set => set.exercise)
    ).size;

    const totalReps = todaySets.reduce(
        (total, set) => total + (Number(set.reps) || 0),
        0
    );

    document.getElementById("exerciseCount").textContent =
        exerciseCount;

    document.getElementById("setCount").textContent =
        todaySets.length;

    document.getElementById("totalReps").textContent =
        totalReps;

    if (todaySets.length === 0) {

        const message = document.createElement("li");

        message.className = "empty-message";

        message.textContent =
            "No workouts logged for this date.";

        list.appendChild(message);

        return;
    }

    appendExerciseGroups(list, todaySets);
}


/* FULL WORKOUT HISTORY */

function renderSets() {

    const list = document.getElementById("setList");

    list.innerHTML = "";

    document.getElementById("sortButton").textContent =
        sortOrder === "newest"
            ? "Newest First"
            : "Oldest First";

    if (sets.length === 0) {

        const message = document.createElement("li");

        message.className = "empty-message";

        message.textContent = "No workouts logged yet.";

        list.appendChild(message);

        return;
    }

    const displaySets = [...sets];

    displaySets.sort(function(a, b) {

        return sortOrder === "newest"
            ? b.date.localeCompare(a.date)
            : a.date.localeCompare(b.date);
    });

    const grouped = new Map();

    displaySets.forEach(function(set) {

        if (!grouped.has(set.date)) {

            grouped.set(set.date, []);
        }

        grouped.get(set.date).push(set);
    });

    grouped.forEach(function(dateSets, date) {

        const dateGroup = document.createElement("li");

        dateGroup.className = "history-date-group";

        const heading = document.createElement("h3");

        heading.textContent = formatDate(date);

        dateGroup.appendChild(heading);

        const dateList = document.createElement("ul");

        dateList.className = "history-exercise-list";

        appendExerciseGroups(dateList, dateSets);

        dateGroup.appendChild(dateList);

        list.appendChild(dateGroup);
    });
}


/* ========================================= */
/* EXERCISE PROGRESS TRACKING                */
/* ========================================= */


/* SELECT PROGRESS CATEGORY */

function selectProgressCategory(category) {

    if (!categories.includes(category)) {
        return;
    }

    progressSelectedCategory = category;

    renderProgressExerciseDropdown();

    renderProgress();
}


/* TOGGLE ARCHIVED EXERCISES */

function toggleArchivedExercises() {

    includeArchived = document.getElementById(
        "includeArchivedExercises"
    ).checked;

    renderProgressExerciseDropdown();

    renderProgress();
}


/* IDENTIFY ARCHIVED EXERCISES */

function getArchivedExercises(category) {

    // Collect active exercise names across all categories.

    const allActiveExercises = new Set(
        Object.values(exerciseLists).flat()
    );

    // Find exercises with historical records that are
    // no longer active in any category.

    const archivedExercises = new Set();

    sets.forEach(function(set) {

        if (
            set.workoutType === category &&
            !allActiveExercises.has(set.exercise)
        ) {
            archivedExercises.add(set.exercise);
        }
    });

    return [...archivedExercises].sort(
        (a, b) => a.localeCompare(b)
    );
}


/* POPULATE PROGRESS EXERCISE DROPDOWN */

function renderProgressExerciseDropdown(preferredExercise = null) {

    highlightProgressCategory();

    const dropdown = document.getElementById("progressExercise");

    const countDisplay = document.getElementById(
        "progressExerciseCount"
    );

    const previousSelection = preferredExercise ?? dropdown.value;

    dropdown.innerHTML = "";

    // Only use active exercises in the selected category.

    const activeExercises = [
        ...new Set(exerciseLists[progressSelectedCategory] || [])
    ].sort(
        (a, b) => a.localeCompare(b)
    );

    const archivedExercises = includeArchived
        ? getArchivedExercises(progressSelectedCategory)
        : [];

    const availableExercises = [
        ...activeExercises,
        ...archivedExercises
    ];

    if (availableExercises.length === 0) {

        const option = document.createElement("option");

        option.value = "";

        option.textContent = "No exercises available";

        dropdown.appendChild(option);

        dropdown.disabled = true;

        countDisplay.textContent = "0 exercises available";

        return;
    }

    dropdown.disabled = false;


    /* ACTIVE EXERCISES */

    if (activeExercises.length > 0) {

        const activeGroup = document.createElement("optgroup");

        activeGroup.label = "Active Exercises";

        activeExercises.forEach(function(exercise) {

            const option = document.createElement("option");

            option.value = exercise;

            option.textContent = exercise;

            activeGroup.appendChild(option);
        });

        dropdown.appendChild(activeGroup);
    }


    /* ARCHIVED EXERCISES */

    if (archivedExercises.length > 0) {

        const archivedGroup = document.createElement("optgroup");

        archivedGroup.label = "Archived Exercises";

        archivedExercises.forEach(function(exercise) {

            const option = document.createElement("option");

            option.value = exercise;

            option.textContent = `${exercise} (Archived)`;

            archivedGroup.appendChild(option);
        });

        dropdown.appendChild(archivedGroup);
    }


    /* RETAIN SELECTED EXERCISE */

    if (availableExercises.includes(previousSelection)) {

        dropdown.value = previousSelection;

    } else {

        dropdown.value = availableExercises[0];
    }


    /* DISPLAY EXERCISE COUNT */

    countDisplay.textContent =
        `${activeExercises.length} active exercise` +
        `${activeExercises.length === 1 ? "" : "s"}`;

    if (includeArchived) {

        countDisplay.textContent +=
            ` · ${archivedExercises.length} archived`;
    }
}


/* SELECT GRAPH METRIC */

function selectProgressMetric(metric) {

    if (!["weight", "reps", "volume"].includes(metric)) {
        return;
    }

    progressMetric = metric;

    renderProgress();
}


function highlightProgressMetric() {

    const buttons = {
        weight: "weightMetricButton",
        reps: "repsMetricButton",
        volume: "volumeMetricButton"
    };

    Object.keys(buttons).forEach(function(metric) {

        const button = document.getElementById(buttons[metric]);

        const isSelected = metric === progressMetric;

        button.classList.toggle(
            "active-metric",
            isSelected
        );

        button.setAttribute(
            "aria-pressed",
            String(isSelected)
        );
    });
}


/* FILTER WORKOUT RECORDS */

function getProgressSets() {

    const exercise =
        document.getElementById("progressExercise").value;

    const period =
        document.getElementById("progressPeriod").value;

    if (exercise === "") {

        return [];
    }

    // Match by exercise name rather than category.
    // Historical Upper records remain visible for
    // exercises that are now categorised as Arms.

    let exerciseSets = sets.filter(function(set) {

        return set.exercise === exercise;
    });

    if (period !== "all") {

        const cutoff = new Date();

        cutoff.setHours(0, 0, 0, 0);

        cutoff.setDate(
            cutoff.getDate() - Number(period) + 1
        );

        const cutoffDate = getLocalDateString(cutoff);

        exerciseSets = exerciseSets.filter(function(set) {

            return set.date >= cutoffDate;
        });
    }

    return exerciseSets;
}


/* CONVERT RECORDED WEIGHT */

function getNumericWeight(weight) {

    if (
        weight === null ||
        weight === undefined ||
        String(weight).trim() === "" ||
        String(weight).trim().toUpperCase() === "BW"
    ) {
        return null;
    }

    const numericWeight = Number(weight);

    if (
        !Number.isFinite(numericWeight) ||
        numericWeight < 0
    ) {
        return null;
    }

    return numericWeight;
}


/* GROUP EXERCISE RECORDS BY DATE */

function getProgressSessions(exerciseSets) {

    const grouped = new Map();

    exerciseSets.forEach(function(set) {

        if (!grouped.has(set.date)) {

            grouped.set(set.date, []);
        }

        grouped.get(set.date).push(set);
    });

    const sessions = [];

    grouped.forEach(function(daySets, date) {

        const numericWeights = daySets
            .map(set => getNumericWeight(set.weight))
            .filter(weight => weight !== null);

        const maxWeight = numericWeights.length > 0
            ? Math.max(...numericWeights)
            : null;

        const validReps = daySets
            .map(set => Number(set.reps))
            .filter(reps => Number.isFinite(reps) && reps > 0);

        const maxReps = validReps.length > 0
            ? Math.max(...validReps)
            : null;

        let totalVolume = 0;

        let weightedSetCount = 0;

        daySets.forEach(function(set) {

            const weight = getNumericWeight(set.weight);

            const reps = Number(set.reps);

            if (
                weight !== null &&
                Number.isFinite(reps) &&
                reps > 0
            ) {

                totalVolume += weight * reps;

                weightedSetCount++;
            }
        });

        sessions.push({

            date: date,

            maxWeight: maxWeight,

            maxReps: maxReps,

            volume: weightedSetCount > 0
                ? Number(totalVolume.toFixed(2))
                : null,

            sets: daySets
        });
    });

    sessions.sort(function(a, b) {

        return a.date.localeCompare(b.date);
    });

    return sessions;
}


/* UPDATE PROGRESS STATISTICS */

function renderProgressStatistics(exerciseSets, sessions) {

    const numericWeights = exerciseSets
        .map(set => getNumericWeight(set.weight))
        .filter(weight => weight !== null);

    const maxWeight = numericWeights.length > 0
        ? Math.max(...numericWeights)
        : null;

    document.getElementById("progressMaxWeight").textContent =
        maxWeight !== null ? `${maxWeight} kg` : "—";

    document.getElementById("progressSessions").textContent =
        sessions.length;

    document.getElementById("progressTotalSets").textContent =
        exerciseSets.length;
}


/* DESTROY EXISTING CHART */

function destroyProgressChart() {

    if (progressChart !== null) {

        progressChart.destroy();

        progressChart = null;
    }
}


/* RENDER PROGRESS GRAPH */

function renderProgressChart(sessions) {

    destroyProgressChart();

    const canvas = document.getElementById("progressChart");

    const wrapper = document.getElementById(
        "progressChartWrapper"
    );

    const title = document.getElementById("progressChartTitle");

    const emptyMessage = document.getElementById(
        "progressEmptyMessage"
    );

    const explanation = document.getElementById(
        "progressMetricExplanation"
    );

    let label;
    let values;
    let unit;

    if (progressMetric === "weight") {

        label = "Heaviest Weight per Training Day";

        values = sessions.map(
            session => session.maxWeight
        );

        unit = "kg";

        explanation.textContent =
            "The heaviest recorded external weight on each training day. " +
            "Bodyweight-only days have no weight value.";

    } else if (progressMetric === "reps") {

        label = "Highest Reps in a Set";

        values = sessions.map(
            session => session.maxReps
        );

        unit = "reps";

        explanation.textContent =
            "The highest repetitions completed in a single set each day. " +
            "This may include sets performed at different weights.";

    } else {

        label = "Weighted Training Volume";

        values = sessions.map(
            session => session.volume
        );

        unit = "kg × reps";

        explanation.textContent =
            "Sum of recorded weight multiplied by repetitions " +
            "for all weighted sets that day. Bodyweight sets are excluded.";
    }

    title.textContent = label;

    if (
        sessions.length === 0 ||
        values.every(value => value === null)
    ) {

        wrapper.style.display = "none";

        emptyMessage.textContent = sessions.length === 0
            ? "No workouts recorded for this exercise and time period."
            : "No applicable records for this metric. Try another metric.";

        return;
    }

    if (typeof Chart === "undefined") {

        wrapper.style.display = "none";

        emptyMessage.textContent =
            "The graph library could not be loaded. Recent records are still available.";

        return;
    }

    wrapper.style.display = "block";

    canvas.style.display = "block";

    emptyMessage.textContent = "";

    const labels = sessions.map(
        session => formatShortDate(session.date)
    );

    progressChart = new Chart(canvas, {

        type: "line",

        data: {

            labels: labels,

            datasets: [

                {
                    label: label,

                    data: values,

                    borderColor: "#222222",

                    backgroundColor: "rgba(34, 34, 34, 0.08)",

                    pointBackgroundColor: "#222222",

                    pointBorderColor: "#222222",

                    pointRadius: 4,

                    pointHoverRadius: 6,

                    borderWidth: 2,

                    tension: 0,

                    fill: false,

                    spanGaps: false
                }
            ]
        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            interaction: {

                mode: "nearest",

                intersect: false
            },

            plugins: {

                legend: {

                    display: false
                },

                tooltip: {

                    callbacks: {

                        label: function(context) {

                            return `${context.parsed.y} ${unit}`;
                        }
                    }
                }
            },

            scales: {

                x: {

                    grid: {

                        display: false
                    },

                    ticks: {

                        maxTicksLimit: 7,

                        maxRotation: 45,

                        minRotation: 0
                    }
                },

                y: {

                    beginAtZero: true,

                    title: {

                        display: true,

                        text: unit
                    },

                    grid: {

                        color: "#e5e5e5"
                    }
                }
            }
        }
    });
}


/* RECENT EXERCISE PERFORMANCE */

function renderProgressRecentSessions(sessions) {

    const container = document.getElementById(
        "progressRecentSessions"
    );

    container.innerHTML = "";

    if (sessions.length === 0) {

        const message = document.createElement("p");

        message.className = "empty-message";

        message.textContent = "No previous records.";

        container.appendChild(message);

        return;
    }

    const recentSessions = [...sessions]
        .reverse()
        .slice(0, 5);

    recentSessions.forEach(function(session) {

        const row = document.createElement("div");

        row.className = "progress-session-row";

        const date = document.createElement("strong");

        date.className = "progress-session-date";

        date.textContent = formatDate(session.date);

        row.appendChild(date);

        const setList = document.createElement("div");

        setList.className = "progress-session-sets";

        session.sets.forEach(function(set) {

            const chip = document.createElement("span");

            chip.className = "progress-set-chip";

            chip.textContent = formatWeightAndReps(
                set.weight,
                set.reps
            );

            setList.appendChild(chip);
        });

        row.appendChild(setList);

        if (session.volume !== null) {

            const volume = document.createElement("p");

            volume.className = "progress-session-volume";

            volume.textContent =
                `Weighted volume: ${session.volume.toLocaleString()} kg × reps`;

            row.appendChild(volume);
        }

        container.appendChild(row);
    });
}


/* MAIN PROGRESS RENDERING FUNCTION */

function renderProgress() {

    highlightProgressCategory();

    highlightProgressMetric();

    const exerciseSets = getProgressSets();

    const sessions = getProgressSessions(exerciseSets);

    renderProgressStatistics(
        exerciseSets,
        sessions
    );

    renderProgressChart(sessions);

    renderProgressRecentSessions(sessions);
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


/* START APPLICATION */

setTimeout(function() {

    checkSession();

}, 500);