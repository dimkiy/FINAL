const seed = {
  people: [
    {
      id: 'p1', avatar: 'photos/p1.jpg', name: 'Анна Сергеевна Волкова',
      department: 'Экологический контроль', job: 'Инженер-эколог',
      phone: '+7 (000) 000-10-01', email: 'anna@example.org',
      birthday: '12-11'
    },
    {
      id: 'p2', avatar: 'photos/p2.jpg', name: 'Илья Олегович Соколов',
      department: 'Лаборатория', job: 'Химик-аналитик',
      phone: '+7 (000) 000-10-02', email: 'ilya@example.org',
      birthday: '03-18'
    },
    {
      id: 'p3', avatar: 'photos/p3.jpg', name: 'Мария Павловна Орлова',
      department: 'Отдел кадров', job: 'Специалист по кадрам',
      phone: '+7 (000) 000-10-03', email: 'maria@example.org',
      birthday: '09-05'
    }
  ],
  leave: [
    { id: 'l1', personId: 'p1', start: '2026-12-14', end: '2026-12-20' },
    { id: 'l2', personId: 'p2', start: '2026-12-21', end: '2027-01-03' }
  ],
  docs: [
    {
      id: 'd1', title: 'Порядок передачи проб', category: 'Регламенты',
      body: 'Проверьте маркировку. Укажите в журнале код объекта, дату отбора и фамилию сотрудника, принявшего пробу.'
    },
    {
      id: 'd2', title: 'Заявка на выездной замер', category: 'Шаблоны',
      body: 'Объект:\nАдрес площадки:\nКонтакт ответственного:\nЖелаемая дата замера:'
    }
  ],
  wiki: [
    {
      id: 'w1', title: 'Как согласовать отпуск', category: 'Кадры',
      body: 'Посмотрите график отпусков отдела. Согласуйте даты с руководителем и передайте заявление в отдел кадров.',
      history: []
    },
    {
      id: 'w2', title: 'Кому передать результаты замеров',
      category: 'Лаборатория',
      body: 'Откройте справочник сотрудников и найдите подразделение «Лаборатория». Контакты аналитика указаны в его карточке.',
      history: []
    }
  ],
  favorites: {}
};

const accounts = [
  { email: 'anna@example.org', password: 'demo2026', personId: 'p1', admin: false },
  { email: 'maria@example.org', password: 'demo2026', personId: 'p3', admin: true }
];