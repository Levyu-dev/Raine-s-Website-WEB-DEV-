const shareBtn = document.querySelector('share-moment-btn');
const modalContainer = document.getElementById('upload-modal-container');

shareBtn.addEventListener('click', async () => {
    if (!modalContainer.innerHTML.trim()) {
        const response = await fetch('float-gallery.html');
        modalContainer.innerHTML = await response.text();

        document.getElementById('close-btn').addEventListener('click', () => {
            modalContainer.innerHTML = '';
        });

        modalContainer.addEventListener('click', (e) => {
            if (e.target === modalContainer) {
                modalContainer.innerHTML = '';
            }
        });

        const fileInput = document.getElementById('photo');
        const labelText = document.getElementById('file-label-text');
        fileInput.addEventListener('change', () => {
            if (fileInput.files.length > 0) {
                labelText.textContent = fileInput.files[0].name;
            }
        });

        const uploadForm = document.getElementById('upload-form');
        uploadForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const file = fileInput.files[0];
            if (!file) return;

            const rawUsername = document.getElementById('username-input')?.value.trim() || 'guest';
            const username = rawUsername.startsWith('@') ? rawUsername : `@${rawUsername}`;

            const imageURL = URL.createObjectURL(file);

            const newCard = document.createElement('article');
            newCard.className = 'customer-card';
            newCard.innerHTML = `
            <img src = "${imageURL}" alt="Photo shared by ${username} at Raine's">
            <div>
                <p>${username}</p>
                <p>1 like</p>
                <button type="button" aria-label="Like photo shared by ${username}">♡</button>
            </div>
            `;

            customerGrid.prepend(newCard);
        });
    }
});
