const API_KEY = 'e1fbaa81-9ffb-4d09-ac93-81cde44693e6'; 
const API_URL_DISHES = 'https://edu.std-900.ist.mospolytech.ru/labs/api/dishes';
const API_URL_ORDERS = 'https://edu.std-900.ist.mospolytech.ru/labs/api/orders';

let allDishes = [];
let allOrders = [];
let orderToDeleteId = null;

async function init() {
    await loadDishes();
    await loadOrders();
    setupModalListeners();
}

async function loadDishes() {
    try {
        const response = await fetch(API_URL_DISHES);
        allDishes = await response.json();
    } catch (error) {
        showNotification('Ошибка загрузки меню');
        console.error(error);
    }
}

async function loadOrders() {
    try {
        const response = await fetch(`${API_URL_ORDERS}?api_key=${API_KEY}`);
        if (!response.ok) throw new Error('Ошибка сети');
        const data = await response.json();
        
        allOrders = data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        renderTable();
    } catch (error) {
        showNotification('Ошибка загрузки заказов. Проверьте API Key.');
        console.error(error);
    }
}

function renderTable() {
    const tbody = document.querySelector('#orders-table tbody');
    tbody.innerHTML = '';

    if (allOrders.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = '<td colspan="6" style="text-align:center;">Заказов нет</td>';
        tbody.appendChild(tr);
        return;
    }

    allOrders.forEach((order, index) => {
        const tr = document.createElement('tr');
        const { dishNames, totalPrice } = getOrderDetails(order);
        const dateStr = new Date(order.created_at).toLocaleString('ru-RU');
        const deliveryTimeStr = order.delivery_type === 'now' 
            ? 'Как можно скорее (с 7:00 до 23:00)' 
            : order.delivery_time;

        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>${dateStr}</td>
            <td>${dishNames}</td>
            <td>${totalPrice} ₽</td>
            <td>${deliveryTimeStr}</td>
            <td class="actions-cell">
                <button class="icon-btn" title="Подробнее" onclick="openViewModal(${order.id})">👁️</button>
                <button class="icon-btn" title="Редактировать" onclick="openEditModal(${order.id})">✏️</button>
                <button class="icon-btn" title="Удалить" onclick="openDeleteModal(${order.id})">🗑️</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function getOrderDetails(order) {
    const dishIds = [order.soup_id, order.main_course_id, order.salad_id, order.drink_id, order.dessert_id];
    let names = [];
    let price = 0;

    dishIds.forEach(id => {
        if (id) {
            const dish = allDishes.find(d => d.id === id);
            if (dish) {
                names.push(dish.name);
                price += dish.price;
            }
        }
    });

    return {
        dishNames: names.join(', ') || 'Ничего не выбрано',
        totalPrice: price
    };
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.add('hidden');
}

function openViewModal(id) {
    const order = allOrders.find(o => o.id === id);
    if (!order) return;

    const { dishNames, totalPrice } = getOrderDetails(order);
    const body = document.getElementById('view-body');
    
    body.innerHTML = `
        <p><b>Дата оформления:</b> ${new Date(order.created_at).toLocaleString('ru-RU')}</p>
        <h3>Доставка</h3>
        <p><b>Имя:</b> ${order.full_name}</p>
        <p><b>Адрес:</b> ${order.delivery_address}</p>
        <p><b>Время доставки:</b> ${order.delivery_type === 'now' ? 'Как можно скорее' : order.delivery_time}</p>
        <p><b>Телефон:</b> ${order.phone}</p>
        <p><b>Email:</b> ${order.email}</p>
        <h3>Комментарий</h3>
        <p>${order.comment || '-'}</p>
        <h3>Состав заказа</h3>
        <p>${dishNames.split(', ').join('<br>')}</p>
        <p><b>Стоимость:</b> ${totalPrice}₽</p>
    `;

    document.getElementById('modal-view').classList.remove('hidden');
}

// РЕДАКТИРОВАНИЕ
function openEditModal(id) {
    const order = allOrders.find(o => o.id === id);
    if (!order) return;

    document.getElementById('edit-id').value = order.id;
    document.getElementById('edit-date-display').textContent = new Date(order.created_at).toLocaleString('ru-RU');
    document.getElementById('edit-name').value = order.full_name;
    document.getElementById('edit-phone').value = order.phone;
    document.getElementById('edit-email').value = order.email;
    document.getElementById('edit-address').value = order.delivery_address;
    document.getElementById('edit-comment').value = order.comment || '';
    
    if (order.delivery_type === 'by_time') {
        document.getElementById('edit-type-time').checked = true;
        document.getElementById('edit-time-container').classList.remove('hidden');
        document.getElementById('edit-time').value = order.delivery_time;
    } else {
        document.getElementById('edit-type-now').checked = true;
        document.getElementById('edit-time-container').classList.add('hidden');
        document.getElementById('edit-time').value = '';
    }

    const { dishNames, totalPrice } = getOrderDetails(order);
    document.getElementById('edit-order-content').innerHTML = dishNames.split(', ').join('<br>');
    document.getElementById('edit-total-price').textContent = `Стоимость: ${totalPrice}₽`;

    document.getElementById('modal-edit').classList.remove('hidden');
}

function setupModalListeners() {
    const radioNow = document.getElementById('edit-type-now');
    const radioTime = document.getElementById('edit-type-time');
    const timeContainer = document.getElementById('edit-time-container');
    const timeInput = document.getElementById('edit-time');

    radioNow.addEventListener('change', () => {
        timeContainer.classList.add('hidden');
        timeInput.required = false;
    });

    radioTime.addEventListener('change', () => {
        timeContainer.classList.remove('hidden');
        timeInput.required = true;
    });

    document.getElementById('confirm-delete-btn').addEventListener('click', deleteOrder);
}

async function saveOrder() {
    const form = document.getElementById('edit-form');
    if (!form.reportValidity()) return;

    const id = document.getElementById('edit-id').value;
    const formData = new FormData(form);
    const oldOrder = allOrders.find(o => o.id == id);

    const data = {
        full_name: formData.get('full_name'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        delivery_address: formData.get('delivery_address'),
        delivery_type: formData.get('delivery_type'),
        delivery_time: formData.get('delivery_type') === 'by_time' ? formData.get('delivery_time') : null,
        comment: formData.get('comment'),
        soup_id: oldOrder.soup_id,
        main_course_id: oldOrder.main_course_id,
        salad_id: oldOrder.salad_id,
        drink_id: oldOrder.drink_id,
        dessert_id: oldOrder.dessert_id
    };

    try {
        const response = await fetch(`${API_URL_ORDERS}/${id}?api_key=${API_KEY}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        if (response.ok) {
            showNotification('Заказ успешно обновлен');
            closeModal('modal-edit');
            loadOrders(); 
        } else {
            const err = await response.json();
            showNotification(`Ошибка: ${err.error}`);
        }
    } catch (e) {
        showNotification('Ошибка сети');
    }
}

function openDeleteModal(id) {
    orderToDeleteId = id;
    document.getElementById('modal-delete').classList.remove('hidden');
}

async function deleteOrder() {
    if (!orderToDeleteId) return;

    try {
        const response = await fetch(`${API_URL_ORDERS}/${orderToDeleteId}?api_key=${API_KEY}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showNotification('Заказ удален');
            closeModal('modal-delete');
            loadOrders();
        } else {
            const err = await response.json();
            showNotification(`Ошибка: ${err.error || 'Не удалось удалить'}`);
        }
    } catch (e) {
        showNotification('Ошибка сети');
    }
}

function showNotification(msg) {
    const notif = document.getElementById('notification');
    const text = document.getElementById('notification-text');
    text.textContent = msg;
    notif.classList.remove('hidden');
    setTimeout(() => {
        notif.classList.add('hidden');
    }, 3000);
}

window.openViewModal = openViewModal;
window.openEditModal = openEditModal;
window.openDeleteModal = openDeleteModal;
window.closeModal = closeModal;
window.saveOrder = saveOrder;

init();