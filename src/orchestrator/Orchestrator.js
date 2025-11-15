/**
 * Главный оркестратор агентов
 * Управляет всеми агентами и координирует создание проектов
 */

import { EventEmitter } from 'events';
import chalk from 'chalk';

export class Orchestrator extends EventEmitter {
  constructor() {
    super();
    this.agents = new Map();
    this.activeProjects = new Map();
    this.taskQueue = [];
    this.isProcessing = false;
  }

  /**
   * Регистрация агента в системе
   */
  registerAgent(name, agent) {
    if (this.agents.has(name)) {
      throw new Error(`Агент ${name} уже зарегистрирован`);
    }

    this.agents.set(name, agent);
    agent.setOrchestrator(this);

    console.log(chalk.green(`✓ Агент ${name} зарегистрирован`));
    this.emit('agent:registered', { name, agent });
  }

  /**
   * Получение агента по имени
   */
  getAgent(name) {
    const agent = this.agents.get(name);
    if (!agent) {
      throw new Error(`Агент ${name} не найден`);
    }
    return agent;
  }

  /**
   * Создание нового проекта
   */
  async createProject(config) {
    const projectId = this.generateProjectId();

    console.log(chalk.blue(`\n🚀 Начинаю создание проекта: ${config.name}`));
    console.log(chalk.gray(`Project ID: ${projectId}\n`));

    const project = {
      id: projectId,
      config,
      status: 'initializing',
      createdAt: new Date(),
      steps: []
    };

    this.activeProjects.set(projectId, project);
    this.emit('project:created', project);

    try {
      // Этап 1: Анализ требований
      await this.runStep(projectId, 'analysis', async () => {
        const analysisAgent = this.getAgent('analysis');
        return await analysisAgent.analyze(config);
      });

      // Этап 2: Создание структуры проекта
      await this.runStep(projectId, 'scaffolding', async () => {
        const scaffoldAgent = this.getAgent('scaffold');
        return await scaffoldAgent.createStructure(project);
      });

      // Этап 3: Настройка backend
      if (config.backend) {
        await this.runStep(projectId, 'backend', async () => {
          const backendAgent = this.getAgent('backend');
          return await backendAgent.setup(project.config.backend, project);
        });
      }

      // Этап 4: Настройка frontend
      if (config.frontend) {
        await this.runStep(projectId, 'frontend', async () => {
          const frontendAgent = this.getAgent('frontend');
          return await frontendAgent.setup(project.config.frontend, project);
        });
      }

      // Этап 5: Настройка базы данных
      if (config.database) {
        await this.runStep(projectId, 'database', async () => {
          const dbAgent = this.getAgent('database');
          return await dbAgent.setup(project.config.database, project);
        });
      }

      // Этап 6: DevOps и CI/CD
      if (config.devops !== false) {
        await this.runStep(projectId, 'devops', async () => {
          const devopsAgent = this.getAgent('devops');
          return await devopsAgent.setup(project);
        });
      }

      // Этап 7: Тестирование
      if (config.testing !== false) {
        await this.runStep(projectId, 'testing', async () => {
          const testAgent = this.getAgent('testing');
          return await testAgent.setup(project);
        });
      }

      // Этап 8: Финализация
      await this.runStep(projectId, 'finalization', async () => {
        const finalAgent = this.getAgent('finalization');
        return await finalAgent.finalize(project);
      });

      project.status = 'completed';
      this.emit('project:completed', project);

      console.log(chalk.green.bold(`\n✓ Проект ${config.name} успешно создан!`));
      console.log(chalk.cyan(`📁 Путь: ${project.path}`));

      return project;

    } catch (error) {
      project.status = 'failed';
      project.error = error.message;
      this.emit('project:failed', { project, error });

      console.log(chalk.red.bold(`\n✗ Ошибка при создании проекта: ${error.message}`));
      throw error;
    }
  }

  /**
   * Выполнение шага создания проекта
   */
  async runStep(projectId, stepName, stepFunction) {
    const project = this.activeProjects.get(projectId);

    console.log(chalk.yellow(`⚙️  ${this.getStepLabel(stepName)}...`));

    const step = {
      name: stepName,
      status: 'running',
      startedAt: new Date()
    };

    project.steps.push(step);
    this.emit('step:started', { projectId, step });

    try {
      const result = await stepFunction();

      step.status = 'completed';
      step.completedAt = new Date();
      step.result = result;

      this.emit('step:completed', { projectId, step });
      console.log(chalk.green(`  ✓ ${this.getStepLabel(stepName)} завершён\n`));

      return result;

    } catch (error) {
      step.status = 'failed';
      step.error = error.message;
      step.completedAt = new Date();

      this.emit('step:failed', { projectId, step, error });
      throw error;
    }
  }

  /**
   * Получение читаемого названия шага
   */
  getStepLabel(stepName) {
    const labels = {
      'analysis': 'Анализ требований',
      'scaffolding': 'Создание структуры проекта',
      'backend': 'Настройка backend',
      'frontend': 'Настройка frontend',
      'database': 'Настройка базы данных',
      'devops': 'Настройка DevOps',
      'testing': 'Настройка тестирования',
      'finalization': 'Финализация проекта'
    };

    return labels[stepName] || stepName;
  }

  /**
   * Генерация уникального ID проекта
   */
  generateProjectId() {
    return `proj_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Получение информации о проекте
   */
  getProject(projectId) {
    return this.activeProjects.get(projectId);
  }

  /**
   * Получение списка всех проектов
   */
  getAllProjects() {
    return Array.from(this.activeProjects.values());
  }

  /**
   * Получение статистики
   */
  getStats() {
    const projects = this.getAllProjects();

    return {
      totalProjects: projects.length,
      completed: projects.filter(p => p.status === 'completed').length,
      failed: projects.filter(p => p.status === 'failed').length,
      inProgress: projects.filter(p => p.status === 'initializing' || p.status === 'running').length,
      agents: this.agents.size
    };
  }
}

export default Orchestrator;
