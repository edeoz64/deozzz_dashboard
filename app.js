// 1. Configuraciones y API Keys (Reales)
const TODO_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyUXR6sTF-0Ga9XUa7Q99nIuqKI-gMNOsAowFpi-vsOw7jgIJYVtFFEpopv0fDGBOM-vA/exec';
const WEATHER_API_KEY = '24e202eaf97319199fa410238a5abdab';
const GEMINI_API_KEY = 'AIzaSyBeR-HzMyBT6WsEnqi5V9qza4x9sjr4UnI';

// Coordenadas de Neiva, Huila
const LAT_NEIVA = 2.9273;
const LON_NEIVA = -75.2818;

let realTodos = [];

// 2. Inicialización
document.addEventListener('DOMContentLoaded', () => {
    initClock();
    fetchDashboardData();

    // Botón de actualizar
    const btnRefresh = document.querySelector('.action-btn');
    if (btnRefresh) {
        btnRefresh.addEventListener('click', () => {
            btnRefresh.classList.add('loading');
            fetchDashboardData().then(() => {
                setTimeout(() => btnRefresh.classList.remove('loading'), 500);
            });
        });
    }
});

// 3. Reloj y Saludo Dinámico
function initClock() {
    const timeEl = document.getElementById('current-time');
    const dateEl = document.getElementById('current-date');
    const greetingEl = document.getElementById('greeting');

    function update() {
        const now = new Date();

        // Formatear la Hora
        const hrs = String(now.getHours()).padStart(2, '0');
        const mins = String(now.getMinutes()).padStart(2, '0');
        timeEl.textContent = `${hrs}:${mins}`;

        // Formatear Fecha
        const options = { weekday: 'long', day: 'numeric', month: 'long' };
        let dateStr = now.toLocaleDateString('es-ES', options);
        // Capitalizar
        dateStr = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
        dateEl.textContent = dateStr;

        // Saludo
        const h = now.getHours();
        let greet = 'Buenos días';
        if (h >= 12 && h < 19) greet = 'Buenas tardes';
        else if (h >= 19) greet = 'Buenas noches';
        greetingEl.textContent = `${greet}, Duvan!`;
    }

    update();
    setInterval(update, 1000);
}

// 4. Obtención de Datos Principal
async function fetchDashboardData() {
    try {
        // Mostrar estados de carga iniciales
        if (realTodos.length === 0) {
            document.getElementById('todo-container').innerHTML = '<div class="loading-pulse">Sincronizando con Telegram...</div>';
            document.getElementById('weather-desc').innerHTML = 'Conectando satélite...';
            document.getElementById('news-container').innerHTML = '<div class="loading-pulse">Gemini está leyendo las noticias hoy...</div>';
        }

        // 1. Obtener Tareas (Google Sheets)
        fetchTodos();

        // 2. Obtener Clima (OpenWeatherMap)
        fetchWeather();

        // 3. Obtener Noticias (Gemini AI) - Solo si el contenedor está vacío para ahorrar API calls al recargar
        const newsContainerContent = document.getElementById('news-container').innerHTML;
        if (newsContainerContent.includes('Gemini') || newsContainerContent.includes('No hay noticias')) {
            fetchAI_News();
        }

    } catch (err) {
        console.error("Error general en el dashboard", err);
    }
}

// ---- Llamadas Individuales a las APIs ----

async function fetchTodos() {
    try {
        const response = await fetch(TODO_SCRIPT_URL);
        realTodos = await response.json();
        renderTodos(realTodos);
    } catch (e) {
        document.getElementById('todo-container').innerHTML = '<p style="color:var(--text-secondary); text-align:center;">Error de conexión.</p>';
    }
}

async function fetchWeather() {
    try {
        const url = `https://api.openweathermap.org/data/2.5/weather?lat=${LAT_NEIVA}&lon=${LON_NEIVA}&appid=${WEATHER_API_KEY}&units=metric&lang=es`;
        const r = await fetch(url);
        const data = await r.json();

        // Mapear lo que requiere la UI
        const mappedData = {
            city: data.name,
            temp: data.main.temp,
            temp_min: data.main.temp_min,
            temp_max: data.main.temp_max,
            description: data.weather[0].description,
        };

        renderWeather(mappedData);
    } catch (e) {
        document.getElementById('weather-desc').textContent = "Error obteniendo clima";
    }
}

async function fetchAI_News() {
    try {
        const prompt = "Busca en la red las 3 noticias de tecnología más importantes o impactantes de HOY a nivel mundial. Devuelve el resultado en idioma ESPAÑOL y EXCLUSIVAMENTE en formato JSON plano usando un array de objetos con esta estructura estricta: [{\"title\": \"titulo de la noticia\", \"summary\": \"resumen de 2 lineas\"}] ... No incluyas nada de texto markdown o comillas invertidas extra, sólo el texto limpio JSON que represente el Array.";

        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
        const body = {
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
                temperature: 0.7,
                response_mime_type: "application/json"
            }
        };

        const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        const data = await res.json();
        const jsonText = data.candidates[0].content.parts[0].text;
        const noticiasArray = JSON.parse(jsonText);

        renderNews(noticiasArray);

    } catch (e) {
        console.error("Error pidiendo a Gemini:", e);
        document.getElementById('news-container').innerHTML = '<p>Error contactando a la IA.</p>';
    }
}

// 5. Renderizado: Clima
function renderWeather(data) {
    // Capitalizar la descripción (ej: "nubes rotas" -> "Nubes rotas")
    const desc = data.description.charAt(0).toUpperCase() + data.description.slice(1);

    document.getElementById('weather-city').textContent = data.city;
    document.getElementById('weather-temp').textContent = `${Math.round(data.temp)}°C`;
    document.getElementById('weather-desc').textContent = desc;

    document.getElementById('weather-min').textContent = `${Math.round(data.temp_min)}°C`;
    document.getElementById('weather-max').textContent = `${Math.round(data.temp_max)}°C`;
}

// 6. Renderizado: Tareas (To-Do)
let isShowingHistory = false;

function renderTodos(todos) {
    const container = document.getElementById('todo-container');
    const title = document.getElementById('todo-title');
    const btnHistory = document.getElementById('toggle-history-btn');

    // Filtrar tareas según la vista
    const activeTodos = todos.filter(t => !t.done);
    const doneTodos = todos.filter(t => t.done);

    const todosToRender = isShowingHistory ? doneTodos : activeTodos;

    // Actualizar UI
    title.textContent = isShowingHistory ? 'Historial (Terminadas)' : 'Pendientes';
    btnHistory.classList.toggle('active', isShowingHistory);

    container.innerHTML = '';

    if (todosToRender.length === 0) {
        container.innerHTML = `<p style="font-size:14px; color:var(--text-secondary); text-align:center; padding: 20px 0;">
            ${isShowingHistory ? 'No hay tareas completadas aún.' : '¡Todo al día! 😎'}
        </p>`;
    } else {
        todosToRender.forEach(todo => {
            const div = document.createElement('div');
            div.className = `todo-item ${todo.done ? 'done' : ''}`;

            div.innerHTML = `
                <input type="checkbox" class="todo-checkbox" ${todo.done ? 'checked' : ''} onchange="toggleTodo(${todo.id})">
                <div>
                    <span class="todo-text">${todo.text}</span>
                    <span class="todo-date">${todo.date}</span>
                </div>
            `;
            container.appendChild(div);
        });
    }

    // Event listener para el botón de historial (solo agregar una vez)
    if (!btnHistory.hasAttribute('data-listener')) {
        btnHistory.addEventListener('click', () => {
            isShowingHistory = !isShowingHistory;
            renderTodos(realTodos);
        });
        btnHistory.setAttribute('data-listener', 'true');
    }
}

// Marcar tarea como completada en el backend
window.toggleTodo = async function (id) {
    const todo = realTodos.find(t => t.id === id);
    if (todo) {
        // Actualización optimista (UI rápida)
        todo.done = !todo.done;
        setTimeout(() => renderTodos(realTodos), 300);

        // Enviar actualización en segundo plano a Google Sheets
        try {
            await fetch(`${TODO_SCRIPT_URL}?action=toggle&id=${id}`);
        } catch (e) {
            console.error('Error al actualizar la tarea', e);
            // Revertir si hay error
            todo.done = !todo.done;
            renderTodos(realTodos);
        }
    }
}

// 7. Renderizado: Noticias
function renderNews(newsArray) {
    const container = document.getElementById('news-container');
    container.innerHTML = '';

    if (!newsArray || newsArray.length === 0) {
        container.innerHTML = '<p>No hay noticias para mostrar en este momento.</p>';
        return;
    }

    newsArray.forEach(news => {
        const div = document.createElement('div');
        div.className = 'news-item';
        div.innerHTML = `
            <h4>${news.title}</h4>
            <p>${news.summary}</p>
        `;
        container.appendChild(div);
    });
}
