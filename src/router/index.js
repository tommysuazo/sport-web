import { createWebHistory, createRouter } from 'vue-router'

import Home from '../views/Home.vue'
import Home2 from '../views/Home2.vue'
import Nfl from '../views/Nfl.vue'
import Nhl from '../views/Nhl.vue'
import Nba from '../views/Nba.vue'
import Nba2 from '../views/Nba2.vue'
import Wnba from '../views/Wnba.vue'
import Test from '../views/Test.vue'

const routes = [
  { path: '/', component: Home },
  { path: '/home2', component: Home2 },
  { path: '/nfl', component: Nfl },
  { path: '/nhl', component: Nhl },
  { path: '/nba', component: Nba },
  { path: '/nba2', component: Nba2 },
  { path: '/wnba', component: Wnba },
  { path: '/test', component: Test },
  { path: '/:pathMatch(.*)', name: 'NotFound', component: Home },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router;
